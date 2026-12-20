package com.foodrescue.admin;

import com.foodrescue.audit.AuditLog;
import com.foodrescue.audit.AuditService;
import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.common.PageResponse;
import com.foodrescue.complaint.Complaint;
import com.foodrescue.complaint.ComplaintRepository;
import com.foodrescue.donation.Donation;
import com.foodrescue.donation.DonationRepository;
import com.foodrescue.mission.MissionService;
import com.foodrescue.notification.Notification;
import com.foodrescue.notification.NotificationService;
import com.foodrescue.organization.Organization;
import com.foodrescue.organization.OrganizationController.OrganizationDto;
import com.foodrescue.organization.OrganizationRepository;
import com.foodrescue.organization.OrganizationType;
import com.foodrescue.organization.VerificationStatus;
import com.foodrescue.review.ReviewService;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import com.foodrescue.user.UserDto;
import com.foodrescue.user.UserRepository;
import com.foodrescue.user.UserStatus;
import com.foodrescue.verification.VerificationDocument;
import com.foodrescue.verification.VerificationDocumentRepository;
import com.foodrescue.verification.VerificationRecord;
import com.foodrescue.verification.VerificationRecordRepository;
import com.foodrescue.volunteer.VolunteerProfile;
import com.foodrescue.volunteer.VolunteerProfileRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Admin actions on people and organizations. Every change writes an audit entry; every verification
 * decision also writes an immutable VerificationRecord and tells the person concerned.
 */
@Service
public class AdminService {

    public record ReasonRequest(@NotBlank @Size(min = 5, max = 500) String reason) {}

    public record DecisionRequest(@NotNull VerificationStatus decision, @Size(max = 1000) String notes) {}

    public record SuspendResult(UserDto user, int missionsReleased, int missionsUnderway) {}

    public record DocumentDto(UUID id, String docType, String originalName, String contentType, long sizeBytes,
                              Instant uploadedAt, String downloadUrl) {
        static DocumentDto of(VerificationDocument d) {
            return new DocumentDto(d.getId(), d.getDocType(), d.getOriginalName(), d.getContentType(), d.getSizeBytes(),
                    d.getUploadedAt(), "/api/verification/documents/" + d.getId());
        }
    }

    public record RecordDto(String subjectType, UUID subjectId, String decision, UUID reviewerId, String notes,
                            Instant createdAt) {
        static RecordDto of(VerificationRecord r) {
            return new RecordDto(r.getSubjectType().name(), r.getSubjectId(), r.getDecision(), r.getReviewerId(),
                    r.getNotes(), r.getCreatedAt());
        }
    }

    public record VolunteerAdminDto(UUID userId, String fullName, String email, String city, String vehicleType,
                                    int serviceRadiusKm, String verificationStatus, boolean acceptingMissions,
                                    String userStatus) {
        static VolunteerAdminDto of(VolunteerProfile v) {
            User u = v.getUser();
            return new VolunteerAdminDto(u.getId(), u.getFullName(), u.getEmail(), u.getCity(), v.getVehicleType().name(),
                    v.getServiceRadiusKm(), v.getVerificationStatus().name(), v.isAcceptingMissions(),
                    u.getStatus().name());
        }
    }

    public record OrganizationAdminDto(OrganizationDto organization, UUID ownerId, String ownerName, String ownerEmail) {}

    /** Everything an admin needs on one screen to decide about a person. */
    public record UserDetail(UserDto user, OrganizationDto organization, VolunteerAdminDto volunteer,
                             List<DocumentDto> documents, List<RecordDto> verificationHistory,
                             ReviewService.RatingSummary rating, long openComplaintsAboutUser) {}

    public record AuditDto(Long id, UUID actorId, String action, String entityType, String entityId, String details,
                           String ipAddress, Instant createdAt) {
        static AuditDto of(AuditLog a) {
            return new AuditDto(a.getId(), a.getActorId(), a.getAction(), a.getEntityType(), a.getEntityId(),
                    a.getDetails(), a.getIpAddress(), a.getCreatedAt());
        }
    }

    /** Counts for the admin work queues. */
    public record QueueSummary(long organizationsPending, long volunteersPending, long donationsPendingReview,
                               long complaintsOpen, long complaintsInReview, long usersSuspended) {}

    private final UserRepository users;
    private final OrganizationRepository organizations;
    private final VolunteerProfileRepository volunteers;
    private final VerificationDocumentRepository documents;
    private final VerificationRecordRepository records;
    private final DonationRepository donations;
    private final ComplaintRepository complaints;
    private final MissionService missionService;
    private final ReviewService reviewService;
    private final NotificationService notifications;
    private final AuditService audit;

    public AdminService(UserRepository users, OrganizationRepository organizations, VolunteerProfileRepository volunteers,
                        VerificationDocumentRepository documents, VerificationRecordRepository records,
                        DonationRepository donations, ComplaintRepository complaints, MissionService missionService,
                        ReviewService reviewService, NotificationService notifications, AuditService audit) {
        this.users = users;
        this.organizations = organizations;
        this.volunteers = volunteers;
        this.documents = documents;
        this.records = records;
        this.donations = donations;
        this.complaints = complaints;
        this.missionService = missionService;
        this.reviewService = reviewService;
        this.notifications = notifications;
        this.audit = audit;
    }

    // ------------------------------------------------------------------ users

    @Transactional(readOnly = true)
    public PageResponse<UserDto> searchUsers(Role role, UserStatus status, String q, Pageable pageable) {
        String query = q == null || q.isBlank() ? null : q.trim();
        return PageResponse.of(users.search(role, status, query, pageable),
                u -> UserDto.of(u, organizations.findByOwnerId(u.getId()).orElse(null)));
    }

    @Transactional(readOnly = true)
    public UserDetail userDetail(UUID userId) {
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        Organization org = organizations.findByOwnerId(userId).orElse(null);
        VolunteerProfile vp = volunteers.findById(userId).orElse(null);
        List<RecordDto> history = new java.util.ArrayList<>();
        if (org != null) {
            records.findBySubjectTypeAndSubjectIdOrderByCreatedAtDesc(VerificationRecord.SubjectType.ORGANIZATION, org.getId())
                    .forEach(r -> history.add(RecordDto.of(r)));
        }
        if (vp != null) {
            records.findBySubjectTypeAndSubjectIdOrderByCreatedAtDesc(VerificationRecord.SubjectType.VOLUNTEER, userId)
                    .forEach(r -> history.add(RecordDto.of(r)));
        }
        history.sort(java.util.Comparator.comparing(RecordDto::createdAt).reversed());
        return new UserDetail(UserDto.of(u, org), org == null ? null : OrganizationDto.of(org),
                vp == null ? null : VolunteerAdminDto.of(vp),
                documents.findByOwnerIdOrderByUploadedAtDesc(userId).stream().map(DocumentDto::of).toList(),
                history, reviewService.summary(userId),
                complaints.countBySubjectUserIdAndStatus(userId, Complaint.Status.OPEN)
                        + complaints.countBySubjectUserIdAndStatus(userId, Complaint.Status.IN_REVIEW));
    }

    @Transactional
    public SuspendResult suspend(AuthUser admin, UUID userId, String reason) {
        if (admin.id().equals(userId)) throw ApiException.badRequest("CANNOT_SUSPEND_SELF", "You cannot suspend your own account.");
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (u.getStatus() == UserStatus.SUSPENDED) throw ApiException.conflict("ALREADY_SUSPENDED", "This account is already suspended.");
        u.setStatus(UserStatus.SUSPENDED);
        int[] missions = u.getRole() == Role.VOLUNTEER
                ? missionService.releaseVolunteerMissions(userId, admin.id(), "account suspended")
                : new int[] { 0, 0 };
        audit.record(admin.id(), "USER_SUSPENDED", "user", userId, reason.trim());
        // Seen if the account is reactivated; a suspended user cannot sign in to read it before then.
        notifications.notify(userId, Notification.Type.ACCOUNT, "Your account was suspended",
                "Reason: " + reason.trim(), "/dashboard");
        return new SuspendResult(UserDto.of(u, organizations.findByOwnerId(userId).orElse(null)), missions[0], missions[1]);
    }

    @Transactional
    public UserDto reactivate(AuthUser admin, UUID userId, String reason) {
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (u.getStatus() == UserStatus.ACTIVE) throw ApiException.conflict("ALREADY_ACTIVE", "This account is already active.");
        u.setStatus(UserStatus.ACTIVE);
        audit.record(admin.id(), "USER_REACTIVATED", "user", userId, reason.trim());
        notifications.notify(userId, Notification.Type.ACCOUNT, "Your account is active again",
                "An administrator has reactivated your account.", "/dashboard");
        return UserDto.of(u, organizations.findByOwnerId(userId).orElse(null));
    }

    // ------------------------------------------------------------------ organizations

    @Transactional(readOnly = true)
    public PageResponse<OrganizationAdminDto> searchOrganizations(OrganizationType type, VerificationStatus status,
                                                                  Pageable pageable) {
        return PageResponse.of(organizations.search(type, status, pageable), o -> new OrganizationAdminDto(
                OrganizationDto.of(o), o.getOwner().getId(), o.getOwner().getFullName(), o.getOwner().getEmail()));
    }

    @Transactional
    public OrganizationDto decideOrganization(AuthUser admin, UUID orgId, DecisionRequest req) {
        requireFinalDecision(req);
        Organization org = organizations.findById(orgId).orElseThrow(() -> ApiException.notFound("Organization"));
        if (org.getVerificationStatus() == req.decision()) {
            throw ApiException.conflict("NO_CHANGE", "The organization is already " + req.decision().name().toLowerCase() + ".");
        }
        if (req.decision() == VerificationStatus.VERIFIED && documents.countByOwnerId(org.getOwner().getId()) == 0) {
            throw ApiException.conflict("NO_DOCUMENTS", "The organization has not uploaded any verification documents yet.");
        }
        org.setVerificationStatus(req.decision());
        String notes = blank(req.notes());
        records.save(new VerificationRecord(VerificationRecord.SubjectType.ORGANIZATION, orgId, req.decision().name(),
                admin.id(), notes));
        audit.record(admin.id(), "ORGANIZATION_" + req.decision().name(), "organization", orgId, notes);
        boolean ok = req.decision() == VerificationStatus.VERIFIED;
        notifications.notify(org.getOwner().getId(), Notification.Type.VERIFICATION_UPDATE,
                ok ? org.getName() + " is verified" : org.getName() + " was not verified",
                ok ? "Your organization has been verified. The limits for new accounts no longer apply."
                   : "Your verification was not approved." + (notes == null ? "" : " Reason: " + notes)
                     + " You can update your details and upload new documents.",
                "/dashboard/organization");
        return OrganizationDto.of(org);
    }

    // ------------------------------------------------------------------ volunteers

    @Transactional(readOnly = true)
    public PageResponse<VolunteerAdminDto> searchVolunteers(VerificationStatus status, Pageable pageable) {
        Page<VolunteerProfile> page = volunteers.search(status, pageable);
        return PageResponse.of(page, VolunteerAdminDto::of);
    }

    @Transactional
    public VolunteerAdminDto decideVolunteer(AuthUser admin, UUID userId, DecisionRequest req) {
        requireFinalDecision(req);
        VolunteerProfile v = volunteers.findById(userId).orElseThrow(() -> ApiException.notFound("Volunteer profile"));
        if (v.getVerificationStatus() == req.decision()) {
            throw ApiException.conflict("NO_CHANGE", "The volunteer is already " + req.decision().name().toLowerCase() + ".");
        }
        boolean wasVerified = v.isVerified();
        v.setVerificationStatus(req.decision());
        String notes = blank(req.notes());
        records.save(new VerificationRecord(VerificationRecord.SubjectType.VOLUNTEER, userId, req.decision().name(),
                admin.id(), notes));
        audit.record(admin.id(), "VOLUNTEER_" + req.decision().name(), "volunteer", userId, notes);
        if (wasVerified && req.decision() == VerificationStatus.REJECTED) {
            missionService.releaseVolunteerMissions(userId, admin.id(), "verification revoked");
        }
        boolean ok = req.decision() == VerificationStatus.VERIFIED;
        notifications.notify(userId, Notification.Type.VERIFICATION_UPDATE,
                ok ? "You are a verified volunteer" : "Volunteer verification not approved",
                ok ? "You can now accept pickup missions near you."
                   : "Your volunteer verification was not approved." + (notes == null ? "" : " Reason: " + notes),
                "/dashboard/volunteer");
        return VolunteerAdminDto.of(v);
    }

    // ------------------------------------------------------------------ audit and queues

    @Transactional(readOnly = true)
    public PageResponse<AuditDto> auditLog(String action, Pageable pageable) {
        return PageResponse.of(audit.list(action, pageable), AuditDto::of);
    }

    @Transactional(readOnly = true)
    public QueueSummary queues() {
        return new QueueSummary(
                organizations.countByVerificationStatus(VerificationStatus.PENDING),
                volunteers.countByVerificationStatus(VerificationStatus.PENDING),
                donations.countByStatus(Donation.Status.PENDING_REVIEW),
                complaints.countByStatus(Complaint.Status.OPEN),
                complaints.countByStatus(Complaint.Status.IN_REVIEW),
                users.countByStatus(UserStatus.SUSPENDED));
    }

    private static void requireFinalDecision(DecisionRequest req) {
        if (req.decision() == VerificationStatus.PENDING) {
            throw ApiException.badRequest("INVALID_DECISION", "Choose VERIFIED or REJECTED.");
        }
        if (req.decision() == VerificationStatus.REJECTED && blank(req.notes()) == null) {
            throw ApiException.badRequest("REASON_REQUIRED", "Please give a reason so the applicant knows what to fix.");
        }
    }

    private static String blank(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
