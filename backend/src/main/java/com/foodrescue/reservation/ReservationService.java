package com.foodrescue.reservation;

import com.foodrescue.audit.AuditService;
import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.common.PageResponse;
import com.foodrescue.config.AppProperties;
import com.foodrescue.donation.Donation;
import com.foodrescue.donation.DonationRepository;
import com.foodrescue.mission.Mission;
import com.foodrescue.mission.MissionRepository;
import com.foodrescue.notification.Notification;
import com.foodrescue.notification.NotificationService;
import com.foodrescue.organization.Organization;
import com.foodrescue.organization.OrganizationRepository;
import com.foodrescue.reservation.ReservationDtos.*;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import com.foodrescue.user.UserRepository;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Atomic, idempotent reservations.
 *
 * <ul>
 *   <li>Stock is taken with one conditional UPDATE (see {@code DonationRepository.takeStock}); the database
 *       row lock serializes concurrent requests and a CHECK constraint forbids negative stock.</li>
 *   <li>Each request carries an Idempotency-Key; repeating it returns the original reservation instead of
 *       booking twice. A unique index on (requester, key) catches simultaneous repeats.</li>
 *   <li>A reservation is HELD for a limited time and must be confirmed with a pickup plan (a mission);
 *       unconfirmed holds are released automatically by {@link #releaseExpiredHolds()}.</li>
 * </ul>
 */
@Service
public class ReservationService {
    private static final Logger log = LoggerFactory.getLogger(ReservationService.class);
    static final BigDecimal LIMITED_MAX_QUANTITY = new BigDecimal("10");
    static final int LIMITED_MAX_ACTIVE = 2;
    static final EnumSet<Reservation.Status> ACTIVE = EnumSet.of(Reservation.Status.HELD, Reservation.Status.CONFIRMED);

    private final ReservationRepository reservations;
    private final ReservationEventRepository events;
    private final ReservationLifecycle lifecycle;
    private final DonationRepository donations;
    private final UserRepository users;
    private final OrganizationRepository organizations;
    private final MissionRepository missions;
    private final NotificationService notifications;
    private final AuditService audit;
    private final TransactionTemplate tx;
    private final Duration hold;

    public ReservationService(ReservationRepository reservations, ReservationEventRepository events,
                              ReservationLifecycle lifecycle, DonationRepository donations, UserRepository users,
                              OrganizationRepository organizations, MissionRepository missions,
                              NotificationService notifications, AuditService audit,
                              PlatformTransactionManager txManager, AppProperties props) {
        this.reservations = reservations;
        this.events = events;
        this.lifecycle = lifecycle;
        this.donations = donations;
        this.users = users;
        this.organizations = organizations;
        this.missions = missions;
        this.notifications = notifications;
        this.audit = audit;
        this.tx = new TransactionTemplate(txManager);
        this.hold = Duration.ofMinutes(props.reservation().holdMinutes());
    }

    public ReservationDto reserve(AuthUser me, ReserveRequest req, String idempotencyKey) {
        if (me.role() != Role.NGO && me.role() != Role.RECIPIENT) {
            throw ApiException.forbidden("Only NGOs and registered recipients can reserve food.");
        }
        if (idempotencyKey == null || !idempotencyKey.matches("^[A-Za-z0-9\\-_]{8,80}$")) {
            throw ApiException.badRequest("IDEMPOTENCY_KEY_REQUIRED", "Send a unique Idempotency-Key header (8 to 80 characters).");
        }
        try {
            return tx.execute(s -> doReserve(me, req, idempotencyKey));
        } catch (ApiException e) {
            // A simultaneous request with the same key may have committed after our key lookup, so a later check
            // (already reserved, no stock left) refused this one. Return the winner's result; otherwise the refusal stands.
            return tx.execute(s -> reservations.findByRequesterIdAndIdempotencyKey(me.id(), idempotencyKey)
                    .map(r -> replay(r, req))
                    .orElseThrow(() -> e));
        } catch (DataIntegrityViolationException e) {
            // A simultaneous request with the same key won the race; return its result.
            log.debug("Idempotent replay race for key {}", idempotencyKey);
            return tx.execute(s -> reservations.findByRequesterIdAndIdempotencyKey(me.id(), idempotencyKey)
                    .map(r -> replay(r, req))
                    .orElseThrow(() -> ApiException.conflict("CONFLICT", "The reservation could not be completed. Please try again.")));
        }
    }

    private ReservationDto doReserve(AuthUser me, ReserveRequest req, String key) {
        var existing = reservations.findByRequesterIdAndIdempotencyKey(me.id(), key);
        if (existing.isPresent()) return replay(existing.get(), req);

        Donation donation = donations.findById(req.donationId()).orElseThrow(() -> ApiException.notFound("Donation"));
        Instant now = Instant.now();
        if (donation.getDonor().getId().equals(me.id())) {
            throw ApiException.badRequest("OWN_DONATION", "You cannot reserve your own donation.");
        }
        if (!donation.isReservable(now)) {
            throw ApiException.conflict("NOT_AVAILABLE", "This donation is no longer available.");
        }
        if (reservations.existsByDonationIdAndRequesterIdAndStatusIn(donation.getId(), me.id(), ACTIVE)) {
            throw ApiException.conflict("ALREADY_RESERVED", "You already have an active reservation for this donation.");
        }
        BigDecimal qty = req.quantity().setScale(2, java.math.RoundingMode.HALF_UP);
        if (qty.compareTo(donation.getAvailableQuantity()) > 0) {
            throw ApiException.conflict("INSUFFICIENT_QUANTITY", "Only " + donation.getAvailableQuantity().stripTrailingZeros().toPlainString()
                    + " " + donation.getUnit().name().toLowerCase(Locale.ROOT) + " left.");
        }

        Organization org = me.role() == Role.NGO ? organizations.findByOwnerId(me.id()).orElse(null) : null;
        boolean trusted = org != null && org.isVerified();
        if (!trusted) {
            // Unverified organizations and individual recipients get limited privileges.
            if (qty.compareTo(LIMITED_MAX_QUANTITY) > 0) {
                throw ApiException.forbidden((me.role() == Role.NGO
                        ? "Until your organization is verified, you can reserve at most "
                        : "Individual recipients can reserve at most ") + LIMITED_MAX_QUANTITY.toPlainString() + " units at a time.");
            }
            long active = reservations.findForRequester(me.id(), ACTIVE, PageRequest.of(0, 1)).getTotalElements();
            if (active >= LIMITED_MAX_ACTIVE) {
                throw ApiException.forbidden("You can have at most " + LIMITED_MAX_ACTIVE + " active reservations"
                        + (me.role() == Role.NGO ? " until your organization is verified." : "."));
            }
        }

        if (donations.takeStock(donation.getId(), qty) == 0) {
            throw ApiException.conflict("NOT_AVAILABLE", "Someone else just reserved this food. Please refresh and try again.");
        }
        User requester = users.getReferenceById(me.id());
        Donation managed = donations.findById(donation.getId()).orElseThrow();
        Instant expires = now.plus(hold);
        if (expires.isAfter(managed.getCollectBy())) expires = managed.getCollectBy();
        Reservation r = reservations.saveAndFlush(new Reservation(managed, requester, org == null ? null : org.getId(),
                qty, key, expires, blank(req.note())));
        lifecycle.record(r, null, me.id(), "Reserved " + qty.stripTrailingZeros().toPlainString());

        notifications.notify(managed.getDonor().getId(), Notification.Type.DONATION_RESERVED,
                "Your donation was reserved",
                (org != null ? org.getName() : "A recipient") + " reserved " + qty.stripTrailingZeros().toPlainString() + " "
                        + managed.getUnit().name().toLowerCase(Locale.ROOT) + " of " + managed.getTitle() + ".",
                "/dashboard/donations");
        audit.record(me.id(), "RESERVATION_CREATED", "RESERVATION", r.getId(), "donation=" + managed.getId() + " qty=" + qty);
        return toDto(r, null);
    }

    private ReservationDto replay(Reservation r, ReserveRequest req) {
        if (!r.getDonation().getId().equals(req.donationId()) || r.getQuantity().compareTo(req.quantity()) != 0) {
            throw ApiException.conflict("IDEMPOTENCY_KEY_REUSED", "This Idempotency-Key was already used for a different request.");
        }
        return toDto(r, missions.findByReservationId(r.getId()).orElse(null));
    }

    @Transactional
    public ReservationDto cancel(AuthUser me, UUID id, String reason) {
        Reservation r = reservations.findById(id).orElseThrow(() -> ApiException.notFound("Reservation"));
        if (!r.getRequester().getId().equals(me.id()) && me.role() != Role.ADMIN) throw ApiException.notFound("Reservation");
        UUID donorId = r.getDonation().getDonor().getId();
        String title = r.getDonation().getTitle();
        String note = "Cancelled by " + (me.role() == Role.ADMIN ? "an administrator" : "the requester")
                + (reason == null || reason.isBlank() ? "" : ": " + reason.trim());
        if (!lifecycle.end(id, Reservation.Status.CANCELLED, me.id(), note, false)) {
            throw ApiException.conflict("NOT_ACTIVE", "This reservation is no longer active.");
        }
        notifications.notify(donorId, Notification.Type.RESERVATION_UPDATE, "Reservation cancelled",
                title + ": the reserved quantity is available again.", "/dashboard/donations");
        audit.record(me.id(), "RESERVATION_CANCELLED", "RESERVATION", id, reason);
        Reservation fresh = reservations.findById(id).orElseThrow();
        return toDto(fresh, missions.findByReservationId(id).orElse(null));
    }

    @Transactional(readOnly = true)
    public PageResponse<ReservationDto> mine(AuthUser me, boolean activeOnly, int page, int size) {
        var statuses = activeOnly ? ACTIVE : EnumSet.allOf(Reservation.Status.class);
        return PageResponse.of(reservations.findForRequester(me.id(), statuses, PageRequest.of(page, size)),
                r -> toDto(r, missions.findByReservationId(r.getId()).orElse(null)));
    }

    /** Reservations on one of the donor's own donations (who is coming and how much). */
    @Transactional(readOnly = true)
    public List<ReservationDto> forDonation(AuthUser me, UUID donationId) {
        Donation d = donations.findById(donationId).orElseThrow(() -> ApiException.notFound("Donation"));
        if (!d.getDonor().getId().equals(me.id()) && me.role() != Role.ADMIN) throw ApiException.notFound("Donation");
        return reservations.findByDonationId(donationId).stream()
                .map(r -> toDto(r, missions.findByReservationId(r.getId()).orElse(null))).toList();
    }

    @Transactional(readOnly = true)
    public List<EventDto> history(AuthUser me, UUID id) {
        Reservation r = reservations.findById(id).orElseThrow(() -> ApiException.notFound("Reservation"));
        boolean allowed = me.role() == Role.ADMIN || r.getRequester().getId().equals(me.id())
                || r.getDonation().getDonor().getId().equals(me.id());
        if (!allowed) throw ApiException.notFound("Reservation");
        return events.findByReservationIdOrderByIdAsc(id).stream().map(EventDto::of).toList();
    }

    /** Releases holds that were never confirmed with a pickup plan. Each one in its own transaction. */
    public int releaseExpiredHolds() {
        int released = 0;
        for (UUID id : reservations.findHeldExpired(Instant.now())) {
            Boolean ok = tx.execute(s -> {
                Reservation r = reservations.findById(id).orElse(null);
                if (r == null) return false;
                UUID requester = r.getRequester().getId();
                String title = r.getDonation().getTitle();
                boolean ended = lifecycle.end(id, Reservation.Status.EXPIRED, null,
                        "Hold expired: no pickup was arranged in time.", true);
                if (ended) {
                    notifications.notify(requester, Notification.Type.RESERVATION_EXPIRED, "Reservation expired",
                            title + ": no pickup was arranged in time, so the food was released for others.",
                            "/dashboard/reservations");
                }
                return ended;
            });
            if (Boolean.TRUE.equals(ok)) released++;
        }
        return released;
    }

    public static ReservationDto toDto(Reservation r, Mission m) {
        Donation d = r.getDonation();
        User u = r.getRequester();
        return new ReservationDto(r.getId(), d.getId(), d.getTitle(), d.getCity(), d.getUnit().name(), r.getQuantity(),
                r.getStatus().name(), r.getExpiresAt(), d.getCollectBy(), r.getNote(), u.getId(), u.getFullName(),
                u.getRole().name(), m == null ? null : m.getId(), m == null ? null : m.getStatus().name(), r.getCreatedAt());
    }

    private static String blank(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
