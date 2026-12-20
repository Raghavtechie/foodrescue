package com.foodrescue.complaint;

import com.foodrescue.audit.AuditService;
import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.common.PageResponse;
import com.foodrescue.donation.Donation;
import com.foodrescue.donation.DonationRepository;
import com.foodrescue.mission.Mission;
import com.foodrescue.mission.MissionRepository;
import com.foodrescue.notification.Notification;
import com.foodrescue.notification.NotificationService;
import com.foodrescue.reservation.Reservation;
import com.foodrescue.reservation.ReservationRepository;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import com.foodrescue.user.UserRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Complaints about a listing or a person. To keep reports meaningful (and to stop them being used to
 * harass people) a complaint that names a listing comes only from someone involved in it, and a complaint
 * about a person must name a listing that both people were involved in.
 */
@Service
public class ComplaintService {

    /** Most complaints one person may have open at once. */
    static final int MAX_OPEN_PER_REPORTER = 5;
    private static final Set<Complaint.Status> NOT_CLOSED = EnumSet.of(Complaint.Status.OPEN, Complaint.Status.IN_REVIEW);

    public record FileRequest(
            @NotNull Complaint.Category category,
            @NotBlank @Size(min = 20, max = 2000) String description,
            UUID donationId,
            UUID subjectUserId) {}

    public record CloseRequest(
            @NotNull Complaint.Status outcome,
            @NotBlank @Size(max = 1000) String resolution) {}

    public record ComplaintDto(
            UUID id, String category, String description, String status, String resolution,
            UUID donationId, String donationTitle, UUID subjectUserId, String subjectName,
            UUID reporterId, String reporterName, Instant createdAt, Instant resolvedAt) {}

    private final ComplaintRepository complaints;
    private final DonationRepository donations;
    private final ReservationRepository reservations;
    private final MissionRepository missions;
    private final UserRepository users;
    private final NotificationService notifications;
    private final AuditService audit;

    public ComplaintService(ComplaintRepository complaints, DonationRepository donations,
                            ReservationRepository reservations, MissionRepository missions, UserRepository users,
                            NotificationService notifications, AuditService audit) {
        this.complaints = complaints;
        this.donations = donations;
        this.reservations = reservations;
        this.missions = missions;
        this.users = users;
        this.notifications = notifications;
        this.audit = audit;
    }

    @Transactional
    public ComplaintDto file(AuthUser reporter, FileRequest req) {
        if (complaints.countByReporterIdAndStatusIn(reporter.id(), NOT_CLOSED) >= MAX_OPEN_PER_REPORTER) {
            throw ApiException.conflict("TOO_MANY_OPEN_COMPLAINTS",
                    "You already have " + MAX_OPEN_PER_REPORTER + " complaints waiting for review. "
                            + "Please wait for one to be resolved.");
        }
        if (req.subjectUserId() != null && req.donationId() == null) {
            throw ApiException.badRequest("DONATION_REQUIRED",
                    "A complaint about a person must name the listing it is about.");
        }
        if (req.donationId() != null) {
            Donation donation = donations.findById(req.donationId())
                    .orElseThrow(() -> ApiException.notFound("Listing"));
            Set<UUID> involved = participants(donation);
            if (!involved.contains(reporter.id())) {
                throw ApiException.forbidden("You can only report a listing you donated, reserved or delivered.");
            }
            if (req.subjectUserId() != null) {
                if (req.subjectUserId().equals(reporter.id())) {
                    throw ApiException.badRequest("INVALID_SUBJECT", "You cannot file a complaint about yourself.");
                }
                if (!involved.contains(req.subjectUserId())) {
                    throw ApiException.badRequest("INVALID_SUBJECT", "That person was not involved in this listing.");
                }
            }
        }

        Complaint c = complaints.save(new Complaint(reporter.id(), req.donationId(), req.subjectUserId(),
                req.category(), req.description().trim()));
        audit.record(reporter.id(), "COMPLAINT_FILED", "complaint", c.getId(), req.category().name());
        return toDtos(List.of(c)).get(0);
    }

    @Transactional(readOnly = true)
    public PageResponse<ComplaintDto> mine(UUID reporterId, Pageable pageable) {
        return page(complaints.findByReporterIdOrderByCreatedAtDesc(reporterId, pageable));
    }

    @Transactional(readOnly = true)
    public ComplaintDto get(AuthUser viewer, UUID id) {
        Complaint c = complaints.findById(id)
                .filter(x -> viewer.role() == Role.ADMIN || x.getReporterId().equals(viewer.id()))
                .orElseThrow(() -> ApiException.notFound("Complaint"));
        return toDtos(List.of(c)).get(0);
    }

    @Transactional(readOnly = true)
    public PageResponse<ComplaintDto> search(Complaint.Status status, Complaint.Category category, Pageable pageable) {
        return page(complaints.search(status, category, pageable));
    }

    @Transactional
    public ComplaintDto startReview(UUID adminId, UUID id) {
        Complaint c = complaints.findById(id).orElseThrow(() -> ApiException.notFound("Complaint"));
        if (c.getStatus() != Complaint.Status.OPEN) {
            throw ApiException.conflict("INVALID_STATE", "Only an open complaint can be put in review.");
        }
        c.startReview();
        audit.record(adminId, "COMPLAINT_IN_REVIEW", "complaint", id, null);
        notifications.notify(c.getReporterId(), Notification.Type.COMPLAINT_UPDATE, "Your complaint is being reviewed",
                "An administrator has started looking into your report.", "/dashboard/complaints/" + id);
        return toDtos(List.of(c)).get(0);
    }

    @Transactional
    public ComplaintDto close(UUID adminId, UUID id, CloseRequest req) {
        if (!req.outcome().isClosed()) {
            throw ApiException.badRequest("INVALID_OUTCOME", "Choose RESOLVED or DISMISSED.");
        }
        Complaint c = complaints.findById(id).orElseThrow(() -> ApiException.notFound("Complaint"));
        if (c.getStatus().isClosed()) {
            throw ApiException.conflict("INVALID_STATE", "This complaint is already closed.");
        }
        c.close(req.outcome(), req.resolution().trim(), adminId, Instant.now());
        audit.record(adminId, "COMPLAINT_" + req.outcome().name(), "complaint", id, null);
        String title = req.outcome() == Complaint.Status.RESOLVED ? "Your complaint was resolved" : "Your complaint was closed";
        notifications.notify(c.getReporterId(), Notification.Type.COMPLAINT_UPDATE, title,
                c.getResolution(), "/dashboard/complaints/" + id);
        return toDtos(List.of(c)).get(0);
    }

    /** Everyone with a part in a listing: the donor, every requester, and every assigned volunteer. */
    private Set<UUID> participants(Donation donation) {
        Set<UUID> ids = new HashSet<>();
        ids.add(donation.getDonor().getId());
        for (Reservation r : reservations.findByDonationId(donation.getId())) ids.add(r.getRequester().getId());
        for (Mission m : missions.findByDonationId(donation.getId())) {
            if (m.getVolunteer() != null) ids.add(m.getVolunteer().getId());
        }
        return ids;
    }

    private PageResponse<ComplaintDto> page(Page<Complaint> page) {
        List<ComplaintDto> items = toDtos(page.getContent());
        return new PageResponse<>(items, page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }

    /** Maps a batch with two lookups (users, listings) instead of one query per row. */
    private List<ComplaintDto> toDtos(List<Complaint> list) {
        Set<UUID> userIds = list.stream()
                .flatMap(c -> java.util.stream.Stream.of(c.getReporterId(), c.getSubjectUserId()))
                .filter(Objects::nonNull).collect(Collectors.toSet());
        Set<UUID> donationIds = list.stream().map(Complaint::getDonationId)
                .filter(Objects::nonNull).collect(Collectors.toSet());
        Map<UUID, String> names = users.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, User::getFullName));
        Map<UUID, String> titles = donations.findAllById(donationIds).stream()
                .collect(Collectors.toMap(Donation::getId, Donation::getTitle));
        Function<UUID, String> name = id -> id == null ? null : names.get(id);
        return list.stream().map(c -> new ComplaintDto(
                c.getId(), c.getCategory().name(), c.getDescription(), c.getStatus().name(), c.getResolution(),
                c.getDonationId(), c.getDonationId() == null ? null : titles.get(c.getDonationId()),
                c.getSubjectUserId(), name.apply(c.getSubjectUserId()),
                c.getReporterId(), name.apply(c.getReporterId()), c.getCreatedAt(), c.getResolvedAt())).toList();
    }
}
