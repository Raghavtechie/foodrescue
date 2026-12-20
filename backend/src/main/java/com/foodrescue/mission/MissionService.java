package com.foodrescue.mission;

import com.foodrescue.analytics.ImpactRecord;
import com.foodrescue.analytics.ImpactRecordRepository;
import com.foodrescue.audit.AuditService;
import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.common.Geo;
import com.foodrescue.common.PageResponse;
import com.foodrescue.donation.Donation;
import com.foodrescue.donation.DonationRepository;
import com.foodrescue.donation.FoodMath;
import com.foodrescue.mission.MissionDtos.*;
import com.foodrescue.notification.Notification;
import com.foodrescue.notification.NotificationService;
import com.foodrescue.organization.Organization;
import com.foodrescue.organization.OrganizationRepository;
import com.foodrescue.reservation.Reservation;
import com.foodrescue.reservation.ReservationLifecycle;
import com.foodrescue.reservation.ReservationRepository;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import com.foodrescue.user.UserRepository;
import com.foodrescue.volunteer.VolunteerProfile;
import com.foodrescue.volunteer.VolunteerProfileRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MissionService {
    private final MissionRepository missions;
    private final MissionEventRepository events;
    private final ReservationRepository reservations;
    private final ReservationLifecycle lifecycle;
    private final DonationRepository donations;
    private final UserRepository users;
    private final OrganizationRepository organizations;
    private final VolunteerProfileRepository volunteers;
    private final VolunteerAllocationService allocation;
    private final ImpactRecordRepository impact;
    private final NotificationService notifications;
    private final AuditService audit;

    public MissionService(MissionRepository missions, MissionEventRepository events, ReservationRepository reservations,
                          ReservationLifecycle lifecycle, DonationRepository donations, UserRepository users,
                          OrganizationRepository organizations, VolunteerProfileRepository volunteers,
                          VolunteerAllocationService allocation, ImpactRecordRepository impact,
                          NotificationService notifications, AuditService audit) {
        this.missions = missions;
        this.events = events;
        this.reservations = reservations;
        this.lifecycle = lifecycle;
        this.donations = donations;
        this.users = users;
        this.organizations = organizations;
        this.volunteers = volunteers;
        this.allocation = allocation;
        this.impact = impact;
        this.notifications = notifications;
        this.audit = audit;
    }

    // ------------------------------------------------------------------ create / assign

    /** Confirms a HELD reservation with a pickup plan: self-pickup, a chosen volunteer, or an open call to volunteers. */
    @Transactional
    public MissionDto create(AuthUser me, CreateMissionRequest req) {
        Reservation r = reservations.findByIdForUpdate(req.reservationId()).orElseThrow(() -> ApiException.notFound("Reservation"));
        if (!r.getRequester().getId().equals(me.id())) throw ApiException.notFound("Reservation");
        if (r.getStatus() != Reservation.Status.HELD) {
            throw ApiException.conflict("NOT_HELD", "A pickup plan can only be added to a held reservation.");
        }
        Instant now = Instant.now();
        if (!r.getExpiresAt().isAfter(now)) throw ApiException.conflict("HOLD_EXPIRED", "This reservation hold has expired.");

        boolean selfPickup = me.role() == Role.RECIPIENT || req.selfPickup();
        Organization org = organizations.findByOwnerId(me.id()).orElse(null);
        if (req.volunteerId() != null && !selfPickup && (org == null || !org.isVerified())) {
            throw ApiException.forbidden("Only verified organizations can assign volunteers directly. Post the mission to nearby volunteers instead.");
        }

        User coordinator = users.findById(me.id()).orElseThrow();
        Mission m = new Mission(r, coordinator, selfPickup);
        m.setNotes(blank(req.notes()));
        if (!selfPickup) {
            m.setDropAddress(blank(req.dropAddress()) != null ? req.dropAddress().trim() : org != null ? org.getAddress() : null);
            m.setDropLatitude(req.dropLatitude() != null ? req.dropLatitude() : org != null ? org.getLatitude() : coordinator.getLatitude());
            m.setDropLongitude(req.dropLongitude() != null ? req.dropLongitude() : org != null ? org.getLongitude() : coordinator.getLongitude());
        }
        missions.save(m);
        event(m, null, me.id(), selfPickup ? "Self-pickup planned" : "Mission created");

        if (selfPickup) {
            m.transition(MissionStatus.ASSIGNED, now);
            event(m, MissionStatus.PENDING, me.id(), "Requester will collect");
        } else if (req.volunteerId() != null) {
            assignVolunteer(m, req.volunteerId(), me.id(), now);
        }

        Reservation.Status from = r.getStatus();
        r.setStatus(Reservation.Status.CONFIRMED);
        r.setExpiresAt(r.getDonation().getCollectBy());
        lifecycle.record(r, from, me.id(), "Pickup plan confirmed");

        Donation d = r.getDonation();
        notifications.notify(d.getDonor().getId(), Notification.Type.RESERVATION_UPDATE, "Pickup arranged",
                d.getTitle() + ": " + (selfPickup ? coordinator.getFullName() + " will collect it." : "a volunteer pickup is being arranged."),
                "/dashboard/donations");
        if (!selfPickup && m.getVolunteer() == null) announceToVolunteers(m, now);
        audit.record(me.id(), "MISSION_CREATED", "MISSION", m.getId(), "selfPickup=" + selfPickup);
        return toDto(m, me, true, null);
    }

    @Transactional
    public MissionDto assign(AuthUser me, UUID missionId, UUID volunteerId) {
        Mission m = coordinatorMission(me, missionId);
        Organization org = organizations.findByOwnerId(me.id()).orElse(null);
        if (org == null || !org.isVerified()) {
            throw ApiException.forbidden("Only verified organizations can assign volunteers directly.");
        }
        if (m.isSelfPickup() || m.getStatus() != MissionStatus.PENDING) {
            throw ApiException.conflict("NOT_ASSIGNABLE", "Only open volunteer missions can be assigned.");
        }
        assignVolunteer(m, volunteerId, me.id(), Instant.now());
        return toDto(m, me, true, null);
    }

    private void assignVolunteer(Mission m, UUID volunteerId, UUID actorId, Instant now) {
        VolunteerProfile v = volunteers.findById(volunteerId)
                .filter(VolunteerProfile::isVerified)
                .filter(p -> p.getUser().isActive())
                .orElseThrow(() -> ApiException.badRequest("VOLUNTEER_NOT_AVAILABLE", "That volunteer is not verified or not available."));
        MissionStatus before = m.getStatus();
        m.setVolunteer(v.getUser());
        m.transition(MissionStatus.ASSIGNED, now);
        event(m, before, actorId, "Assigned to " + v.getUser().getFullName());
        notifications.notify(v.getUserId(), Notification.Type.VOLUNTEER_ASSIGNED, "New rescue mission assigned",
                m.getReservation().getDonation().getTitle() + ": collect by " + m.getReservation().getDonation().getCollectBy(),
                "/dashboard/missions/" + m.getId());
    }

    private void announceToVolunteers(Mission m, Instant now) {
        Donation d = m.getReservation().getDonation();
        List<UUID> ids = allocation.suggest(d.getLatitude(), d.getLongitude(), now, 10).stream()
                .map(VolunteerSuggestion::volunteerId).toList();
        notifications.notifyAll(ids, Notification.Type.MISSION_AVAILABLE, "Pickup needed nearby",
                d.getTitle() + " in " + d.getCity() + " needs a volunteer.", "/dashboard/volunteer");
    }

    // ------------------------------------------------------------------ volunteer actions

    @Transactional
    public MissionDto accept(AuthUser me, UUID missionId) {
        if (me.role() != Role.VOLUNTEER) throw ApiException.forbidden("Only volunteers can accept missions.");
        VolunteerProfile v = volunteers.findById(me.id()).orElseThrow(() -> ApiException.notFound("Volunteer profile"));
        if (!v.isVerified()) throw ApiException.forbidden("Your volunteer profile must be verified before you can accept missions.");
        Mission m = missions.findDetailed(missionId).orElseThrow(() -> ApiException.notFound("Mission"));
        if (m.isSelfPickup() || m.getStatus() != MissionStatus.PENDING) {
            throw ApiException.conflict("ALREADY_TAKEN", "This mission has already been taken or is no longer open.");
        }
        if (!m.getReservation().getDonation().getCollectBy().isAfter(Instant.now())) {
            throw ApiException.conflict("DEADLINE_PASSED", "The collection deadline has passed.");
        }
        m.setVolunteer(v.getUser());
        m.transition(MissionStatus.ASSIGNED, Instant.now());
        missions.saveAndFlush(m); // @Version makes a simultaneous second accept fail with 409
        event(m, MissionStatus.PENDING, me.id(), "Accepted by " + v.getUser().getFullName());
        notifications.notify(m.getCoordinator().getId(), Notification.Type.VOLUNTEER_ASSIGNED, "Volunteer on board",
                v.getUser().getFullName() + " accepted the pickup of " + m.getReservation().getDonation().getTitle() + ".",
                "/dashboard/missions/" + m.getId());
        return toDto(m, me, true, null);
    }

    @Transactional
    public MissionDto decline(AuthUser me, UUID missionId, String note) {
        Mission m = missions.findDetailed(missionId).orElseThrow(() -> ApiException.notFound("Mission"));
        if (m.getVolunteer() == null || !m.getVolunteer().getId().equals(me.id())) throw ApiException.notFound("Mission");
        if (m.getStatus() != MissionStatus.ASSIGNED) {
            throw ApiException.conflict("CANNOT_DECLINE", "You can only decline a mission before pickup starts.");
        }
        m.transition(MissionStatus.PENDING, Instant.now());
        event(m, MissionStatus.ASSIGNED, me.id(), "Declined by volunteer" + (blank(note) == null ? "" : ": " + note.trim()));
        notifications.notify(m.getCoordinator().getId(), Notification.Type.PICKUP_UPDATE, "Volunteer declined",
                "The volunteer declined the pickup of " + m.getReservation().getDonation().getTitle() + ". It is open to other volunteers again.",
                "/dashboard/missions/" + m.getId());
        announceToVolunteers(m, Instant.now());
        return toDto(m, me, true, null);
    }

    /**
     * Used when an admin suspends a volunteer or revokes their verification: missions they were assigned
     * but had not started go back to PENDING for other volunteers. Returns how many were released and how
     * many are already under way (those stay with the volunteer and need an admin to follow up).
     */
    @Transactional
    public int[] releaseVolunteerMissions(UUID volunteerId, UUID adminId, String reason) {
        Instant now = Instant.now();
        List<Mission> active = missions.findForVolunteer(volunteerId,
                EnumSet.of(MissionStatus.ASSIGNED, MissionStatus.PICKUP_STARTED, MissionStatus.COLLECTED),
                org.springframework.data.domain.Pageable.unpaged()).getContent();
        int released = 0;
        int underway = 0;
        for (Mission m : active) {
            if (m.getStatus() != MissionStatus.ASSIGNED) { underway++; continue; }
            m.transition(MissionStatus.PENDING, now);
            event(m, MissionStatus.ASSIGNED, adminId, "Volunteer removed by an administrator: " + reason);
            notifications.notify(m.getCoordinator().getId(), Notification.Type.PICKUP_UPDATE, "Volunteer unavailable",
                    "The volunteer for " + m.getReservation().getDonation().getTitle()
                            + " is no longer available. The pickup is open to other volunteers again.",
                    "/dashboard/missions/" + m.getId());
            announceToVolunteers(m, now);
            released++;
        }
        return new int[] { released, underway };
    }

    // ------------------------------------------------------------------ status changes

    @Transactional
    public MissionDto updateStatus(AuthUser me, UUID missionId, MissionStatus target, String note) {
        Mission m = missions.findDetailed(missionId).orElseThrow(() -> ApiException.notFound("Mission"));
        if (!canView(m, me)) throw ApiException.notFound("Mission");
        if (!allowedActions(m, me).contains(target.name())) {
            if (!m.getStatus().canMoveTo(target)) {
                throw ApiException.conflict("INVALID_TRANSITION", "A mission cannot move from " + m.getStatus() + " to " + target + ".");
            }
            throw ApiException.forbidden("You cannot make this change to the mission.");
        }
        Instant now = Instant.now();
        if (target == MissionStatus.CANCELLED) {
            lifecycle.end(m.getReservation().getId(), Reservation.Status.RELEASED, me.id(),
                    "Mission cancelled by coordinator" + (blank(note) == null ? "" : ": " + note.trim()), false);
            return toDto(missions.findDetailed(missionId).orElseThrow(), me, true, null);
        }

        MissionStatus before = m.getStatus();
        m.transition(target, now);
        if (target == MissionStatus.FAILED) m.setFailureReason(blank(note));
        missions.saveAndFlush(m);
        event(m, before, me.id(), note);

        Reservation r = m.getReservation();
        Donation d = r.getDonation();
        switch (target) {
            case PICKUP_STARTED -> notifyParties(m, me, Notification.Type.PICKUP_UPDATE, "Pickup started",
                    "Someone is on the way to collect " + d.getTitle() + ".");
            case COLLECTED -> notifyParties(m, me, Notification.Type.PICKUP_UPDATE, "Food collected",
                    d.getTitle() + " has been collected from the donor.");
            case DELIVERED -> completeDelivery(m, r, d, me, now);
            case FAILED -> failMission(m, r, d, before, me, note);
            default -> { }
        }
        audit.record(me.id(), "MISSION_" + target.name(), "MISSION", m.getId(), note);
        // Re-read: stock updates clear the persistence context.
        return toDto(missions.findDetailed(missionId).orElseThrow(), me, true, null);
    }

    private void completeDelivery(Mission m, Reservation r, Donation d, AuthUser me, Instant now) {
        Reservation.Status from = r.getStatus();
        r.setStatus(Reservation.Status.COMPLETED);
        lifecycle.record(r, from, me.id(), "Delivered");
        if (!impact.existsByMissionId(m.getId())) {
            BigDecimal kg = FoodMath.estimateKg(d, r.getQuantity());
            impact.save(new ImpactRecord(m.getId(), d.getId(), d.getDonor().getId(), r.getRequester().getId(),
                    r.getOrganizationId(), d.getCategory().name(), r.getQuantity(), d.getUnit().name(), kg,
                    FoodMath.estimateMeals(d.getUnit(), r.getQuantity(), kg), now));
        }
        completeDonationIfDone(d);
        notifyParties(m, me, Notification.Type.DELIVERY_CONFIRMED, "Food delivered",
                d.getTitle() + " was delivered. Thank you for rescuing food!");
    }

    private void failMission(Mission m, Reservation r, Donation d, MissionStatus before, AuthUser me, String note) {
        Reservation.Status from = r.getStatus();
        r.setStatus(Reservation.Status.RELEASED);
        lifecycle.record(r, from, me.id(), "Mission failed" + (note == null ? "" : ": " + note));
        reservations.saveAndFlush(r);
        if (before == MissionStatus.PICKUP_STARTED) {
            // Food never left the donor, so it can be offered again (if still before its deadline).
            donations.returnStock(d.getId(), r.getQuantity());
        }
        notifyParties(m, me, Notification.Type.PICKUP_UPDATE, "Mission failed",
                d.getTitle() + ": the rescue mission could not be completed" + (note == null ? "." : ": " + note));
    }

    /** A donation is complete once nothing is left to give out and no reservation is still active. */
    void completeDonationIfDone(Donation d) {
        Donation fresh = donations.findById(d.getId()).orElseThrow();
        boolean noneLeft = fresh.getAvailableQuantity().signum() == 0 || !fresh.getCollectBy().isAfter(Instant.now());
        long active = reservations.countByDonationIdAndStatusIn(fresh.getId(),
                EnumSet.of(Reservation.Status.HELD, Reservation.Status.CONFIRMED));
        if (noneLeft && active == 0 && (fresh.getStatus() == Donation.Status.FULLY_RESERVED || fresh.getStatus() == Donation.Status.AVAILABLE
                || fresh.getStatus() == Donation.Status.EXPIRED)) {
            fresh.setStatus(Donation.Status.COMPLETED);
        }
    }

    @Transactional
    public MissionDto confirmDelivery(AuthUser me, UUID missionId) {
        Mission m = coordinatorMission(me, missionId);
        if (m.getStatus() != MissionStatus.DELIVERED) throw ApiException.conflict("NOT_DELIVERED", "The mission has not been marked delivered.");
        if (m.getDeliveryConfirmedAt() == null) {
            m.setDeliveryConfirmedAt(Instant.now());
            event(m, MissionStatus.DELIVERED, me.id(), "Receipt confirmed by recipient organization");
            if (m.getVolunteer() != null) {
                notifications.notify(m.getVolunteer().getId(), Notification.Type.DELIVERY_CONFIRMED, "Delivery confirmed",
                        "The recipient confirmed receiving " + m.getReservation().getDonation().getTitle() + ".",
                        "/dashboard/missions/" + m.getId());
            }
        }
        return toDto(m, me, true, null);
    }

    // ------------------------------------------------------------------ queries

    @Transactional(readOnly = true)
    public MissionDto get(AuthUser me, UUID id) {
        Mission m = missions.findDetailed(id).orElseThrow(() -> ApiException.notFound("Mission"));
        if (!canView(m, me)) throw ApiException.notFound("Mission");
        return toDto(m, me, true, null);
    }

    @Transactional(readOnly = true)
    public PageResponse<MissionDto> mine(AuthUser me, boolean activeOnly, int page, int size) {
        Set<MissionStatus> statuses = activeOnly
                ? EnumSet.of(MissionStatus.PENDING, MissionStatus.ASSIGNED, MissionStatus.PICKUP_STARTED, MissionStatus.COLLECTED)
                : EnumSet.allOf(MissionStatus.class);
        var p = PageRequest.of(page, size);
        var result = me.role() == Role.VOLUNTEER
                ? missions.findForVolunteer(me.id(), statuses, p)
                : missions.findForCoordinator(me.id(), statuses, p);
        return PageResponse.of(result, m -> toDto(m, me, false, null));
    }

    /** Open pickups within the volunteer's radius, nearest and most urgent first. Exact addresses are shown after accepting. */
    @Transactional(readOnly = true)
    public List<MissionDto> opportunities(AuthUser me) {
        if (me.role() != Role.VOLUNTEER) throw ApiException.forbidden("Only volunteers can view pickup opportunities.");
        VolunteerProfile v = volunteers.findById(me.id()).orElseThrow(() -> ApiException.notFound("Volunteer profile"));
        User u = v.getUser();
        Instant now = Instant.now();
        List<MissionDto> out = new ArrayList<>();
        for (Mission m : missions.findOpen(now)) {
            Donation d = m.getReservation().getDonation();
            Double km = Geo.distanceKmOrNull(u.getLatitude(), u.getLongitude(), d.getLatitude(), d.getLongitude());
            if (km != null && km > v.getServiceRadiusKm()) continue;
            out.add(toDto(m, me, false, km));
        }
        out.sort(Comparator.comparing(MissionDto::collectBy)
                .thenComparing(MissionDto::distanceKm, Comparator.nullsLast(Comparator.naturalOrder())));
        return out;
    }

    @Transactional(readOnly = true)
    public List<VolunteerSuggestion> suggestions(AuthUser me, UUID missionId) {
        Mission m = coordinatorMission(me, missionId);
        Donation d = m.getReservation().getDonation();
        return allocation.suggest(d.getLatitude(), d.getLongitude(), Instant.now(), 10);
    }

    @Transactional(readOnly = true)
    public PageResponse<MissionDto> adminSearch(AuthUser admin, MissionStatus status, int page, int size) {
        return PageResponse.of(missions.search(status, PageRequest.of(page, size)), m -> toDto(m, admin, false, null));
    }

    /** Missions not yet collected (PENDING or ASSIGNED) whose donation deadline has passed. */
    @Transactional(readOnly = true)
    public List<UUID> missionsPastDeadline() {
        return missions.findUncollectedPastDeadline(Instant.now()).stream().map(Mission::getId).toList();
    }

    /**
     * Expires one uncollected mission whose deadline passed (the scheduler calls this once per mission, each in
     * its own transaction, so one failure does not undo the rest). Re-checks the state; returns true if it expired.
     */
    @Transactional
    public boolean expireMission(UUID missionId) {
        Mission m = missions.findDetailed(missionId).orElse(null);
        if (m == null) return false;
        if (m.getStatus() != MissionStatus.PENDING && m.getStatus() != MissionStatus.ASSIGNED) return false;
        Donation d = m.getReservation().getDonation();
        if (d.getCollectBy().isAfter(Instant.now())) return false;
        UUID coordinator = m.getCoordinator().getId();
        UUID volunteer = m.getVolunteer() == null ? null : m.getVolunteer().getId();
        String title = d.getTitle();
        if (!lifecycle.end(m.getReservation().getId(), Reservation.Status.EXPIRED, null,
                "Collection deadline passed before pickup.", true)) {
            return false;
        }
        String body = title + ": the collection deadline passed before pickup, so the reservation expired.";
        notifications.notify(coordinator, Notification.Type.RESERVATION_EXPIRED, "Pickup deadline passed", body,
                "/dashboard/reservations");
        notifications.notify(volunteer, Notification.Type.PICKUP_UPDATE, "Pickup cancelled", body, "/dashboard/missions");
        return true;
    }

    // ------------------------------------------------------------------ helpers

    private Mission coordinatorMission(AuthUser me, UUID id) {
        Mission m = missions.findDetailed(id).orElseThrow(() -> ApiException.notFound("Mission"));
        if (!m.getCoordinator().getId().equals(me.id())) throw ApiException.notFound("Mission");
        return m;
    }

    boolean canView(Mission m, AuthUser me) {
        if (me.role() == Role.ADMIN) return true;
        if (m.getCoordinator().getId().equals(me.id())) return true;
        if (m.getVolunteer() != null && m.getVolunteer().getId().equals(me.id())) return true;
        if (m.getReservation().getDonation().getDonor().getId().equals(me.id())) return true;
        // Verified volunteers may view open missions (without exact addresses) in order to accept them.
        return me.role() == Role.VOLUNTEER && m.getStatus() == MissionStatus.PENDING && !m.isSelfPickup();
    }

    /** The status changes this user may make right now; the UI shows exactly these buttons. */
    List<String> allowedActions(Mission m, AuthUser me) {
        boolean coordinator = m.getCoordinator().getId().equals(me.id());
        boolean volunteer = m.getVolunteer() != null && m.getVolunteer().getId().equals(me.id());
        boolean collector = volunteer || (m.isSelfPickup() && coordinator);
        List<String> a = new ArrayList<>();
        switch (m.getStatus()) {
            case PENDING -> {
                if (coordinator) a.add("CANCELLED");
                if (me.role() == Role.VOLUNTEER && !m.isSelfPickup()) a.add("ACCEPT");
            }
            case ASSIGNED -> {
                if (collector) a.add("PICKUP_STARTED");
                if (coordinator) a.add("CANCELLED");
                if (volunteer) a.add("DECLINE");
            }
            case PICKUP_STARTED -> {
                if (collector) a.add("COLLECTED");
                if (collector || coordinator) a.add("FAILED");
            }
            case COLLECTED -> {
                if (collector) a.add("DELIVERED");
                if (collector || coordinator) a.add("FAILED");
            }
            case DELIVERED -> {
                if (coordinator && !m.isSelfPickup() && m.getDeliveryConfirmedAt() == null) a.add("CONFIRM_RECEIPT");
            }
            default -> { }
        }
        return a;
    }

    private void notifyParties(Mission m, AuthUser actor, Notification.Type type, String title, String body) {
        Set<UUID> ids = new LinkedHashSet<>();
        ids.add(m.getCoordinator().getId());
        ids.add(m.getReservation().getDonation().getDonor().getId());
        if (m.getVolunteer() != null) ids.add(m.getVolunteer().getId());
        ids.remove(actor.id());
        notifications.notifyAll(ids, type, title, body, "/dashboard/missions/" + m.getId());
    }

    private void event(Mission m, MissionStatus from, UUID actorId, String note) {
        events.save(new MissionEvent(m.getId(), from == null ? null : from.name(), m.getStatus().name(), actorId, note));
    }

    MissionDto toDto(Mission m, AuthUser viewer, boolean withEvents, Double distanceKm) {
        Reservation r = m.getReservation();
        Donation d = r.getDonation();
        boolean involved = viewer.role() == Role.ADMIN || m.getCoordinator().getId().equals(viewer.id())
                || (m.getVolunteer() != null && m.getVolunteer().getId().equals(viewer.id()))
                || d.getDonor().getId().equals(viewer.id());
        boolean seesDrop = involved && !d.getDonor().getId().equals(viewer.id()) || viewer.role() == Role.ADMIN;
        Organization donorOrg = d.getOrganization();
        String donorName = donorOrg != null ? donorOrg.getName() : d.getDonor().getFullName();
        Organization coordOrg = organizations.findByOwnerId(m.getCoordinator().getId()).orElse(null);
        String coordinatorName = coordOrg != null ? coordOrg.getName() : m.getCoordinator().getFullName();
        User vol = m.getVolunteer();
        List<EventDto> ev = withEvents && involved
                ? events.findByMissionIdOrderByIdAsc(m.getId()).stream()
                    .map(e -> new EventDto(e.getFromStatus(), e.getToStatus(), e.getNote(), e.getCreatedAt())).toList()
                : null;
        return new MissionDto(m.getId(), m.getStatus().name(), m.isSelfPickup(), r.getId(), d.getId(), d.getTitle(),
                d.getCategory().name(), r.getQuantity(), d.getUnit().name(), d.getCollectBy(), d.urgency(Instant.now()).name(),
                donorName, involved ? d.getDonor().getPhone() : null,
                d.getCity(), involved ? d.getPickupAddress() : null,
                involved ? d.getLatitude() : Geo.approximate(d.getLatitude()),
                involved ? d.getLongitude() : Geo.approximate(d.getLongitude()), !involved,
                involved ? d.getPickupInstructions() : null,
                involved ? Geo.osmDirectionsUrl(d.getLatitude(), d.getLongitude()) : null,
                coordinatorName, involved ? m.getCoordinator().getPhone() : null,
                vol == null ? null : vol.getId(), vol == null ? null : vol.getFullName(),
                vol != null && involved ? vol.getPhone() : null,
                seesDrop ? m.getDropAddress() : null,
                seesDrop ? m.getDropLatitude() : null, seesDrop ? m.getDropLongitude() : null,
                seesDrop && m.getDropLatitude() != null && m.getDropLongitude() != null
                        ? Geo.osmDirectionsUrl(m.getDropLatitude(), m.getDropLongitude()) : null,
                m.getNotes(), m.getFailureReason(), m.getAssignedAt(), m.getPickupStartedAt(), m.getCollectedAt(),
                m.getDeliveredAt(), m.getDeliveryConfirmedAt(), m.getCreatedAt(),
                distanceKm == null ? null : Math.round(distanceKm * 10) / 10.0,
                allowedActions(m, viewer), ev);
    }

    private static String blank(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
