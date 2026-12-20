package com.foodrescue.review;

import com.foodrescue.audit.AuditService;
import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.common.PageResponse;
import com.foodrescue.mission.Mission;
import com.foodrescue.mission.MissionRepository;
import com.foodrescue.mission.MissionStatus;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import com.foodrescue.user.UserRepository;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Ratings between the people in a delivered mission: the donor, the coordinator (NGO or recipient)
 * and the volunteer, if there was one. Reviews can be left for 14 days after delivery and cannot be edited.
 */
@Service
public class ReviewService {

    static final Duration REVIEW_WINDOW = Duration.ofDays(14);

    public record ReviewRequest(
            @NotNull UUID subjectId,
            @NotNull @Min(1) @Max(5) Integer rating,
            @Size(max = 1000) String comment) {}

    public record ReviewDto(UUID id, UUID missionId, UUID reviewerId, String reviewerName, String reviewerRole,
                            UUID subjectId, int rating, String comment, Instant createdAt) {}

    /** Who the caller may still rate on a mission, and what has been said so far. */
    public record MissionReviewsDto(List<Participant> canReview, List<ReviewDto> reviews) {}

    public record Participant(UUID userId, String name, String role) {}

    public record RatingSummary(UUID userId, long count, BigDecimal average) {}

    private final ReviewRepository reviews;
    private final MissionRepository missions;
    private final UserRepository users;
    private final AuditService audit;

    public ReviewService(ReviewRepository reviews, MissionRepository missions, UserRepository users, AuditService audit) {
        this.reviews = reviews;
        this.missions = missions;
        this.users = users;
        this.audit = audit;
    }

    @Transactional
    public ReviewDto create(AuthUser reviewer, UUID missionId, ReviewRequest req) {
        Mission mission = missions.findDetailed(missionId).orElseThrow(() -> ApiException.notFound("Mission"));
        Map<UUID, User> people = participants(mission);
        if (!people.containsKey(reviewer.id())) throw ApiException.notFound("Mission");
        if (mission.getStatus() != MissionStatus.DELIVERED || mission.getDeliveredAt() == null) {
            throw ApiException.conflict("NOT_DELIVERED", "You can leave a review once the food has been delivered.");
        }
        if (Instant.now().isAfter(mission.getDeliveredAt().plus(REVIEW_WINDOW))) {
            throw ApiException.conflict("REVIEW_WINDOW_CLOSED", "Reviews can only be left within 14 days of delivery.");
        }
        if (req.subjectId().equals(reviewer.id())) {
            throw ApiException.badRequest("INVALID_SUBJECT", "You cannot review yourself.");
        }
        if (!people.containsKey(req.subjectId())) {
            throw ApiException.badRequest("INVALID_SUBJECT", "That person was not part of this mission.");
        }
        if (reviews.existsByMissionIdAndReviewerIdAndSubjectId(missionId, reviewer.id(), req.subjectId())) {
            throw ApiException.conflict("ALREADY_REVIEWED", "You have already reviewed this person for this mission.");
        }
        String comment = req.comment() == null || req.comment().isBlank() ? null : req.comment().trim();
        Review saved;
        try {
            saved = reviews.saveAndFlush(new Review(missionId, reviewer.id(), req.subjectId(), req.rating(), comment));
        } catch (DataIntegrityViolationException e) {
            // A second request raced past the exists check; the unique index ux_review_once caught it.
            throw ApiException.conflict("ALREADY_REVIEWED", "You have already reviewed this person for this mission.");
        }
        audit.record(reviewer.id(), "REVIEW_CREATED", "review", saved.getId(), "rating=" + req.rating());
        return toDto(saved, people);
    }

    @Transactional(readOnly = true)
    public MissionReviewsDto forMission(AuthUser viewer, UUID missionId) {
        Mission mission = missions.findDetailed(missionId).orElseThrow(() -> ApiException.notFound("Mission"));
        Map<UUID, User> people = participants(mission);
        if (!people.containsKey(viewer.id()) && viewer.role() != Role.ADMIN) throw ApiException.notFound("Mission");

        List<Review> existing = reviews.findByMissionIdOrderByCreatedAtAsc(missionId);
        boolean open = mission.getStatus() == MissionStatus.DELIVERED && mission.getDeliveredAt() != null
                && !Instant.now().isAfter(mission.getDeliveredAt().plus(REVIEW_WINDOW));
        List<Participant> canReview = List.of();
        if (open && people.containsKey(viewer.id())) {
            Set<UUID> done = existing.stream().filter(r -> r.getReviewerId().equals(viewer.id()))
                    .map(Review::getSubjectId).collect(Collectors.toSet());
            canReview = people.values().stream()
                    .filter(u -> !u.getId().equals(viewer.id()) && !done.contains(u.getId()))
                    .map(u -> new Participant(u.getId(), u.getFullName(), u.getRole().name())).toList();
        }
        return new MissionReviewsDto(canReview, existing.stream().map(r -> toDto(r, people)).toList());
    }

    /** Any signed-in user may see a person's average rating; it helps decide whom to work with. */
    @Transactional(readOnly = true)
    public RatingSummary summary(UUID userId) {
        if (!users.existsById(userId)) throw ApiException.notFound("User");
        Object[] row = reviews.summary(userId).get(0);
        long count = ((Number) row[0]).longValue();
        BigDecimal avg = row[1] == null ? null
                : BigDecimal.valueOf(((Number) row[1]).doubleValue()).setScale(1, RoundingMode.HALF_UP);
        return new RatingSummary(userId, count, avg);
    }

    /** The full text of reviews is shown only to the person reviewed and to admins. */
    @Transactional(readOnly = true)
    public PageResponse<ReviewDto> received(AuthUser viewer, UUID userId, Pageable pageable) {
        if (!viewer.id().equals(userId) && viewer.role() != Role.ADMIN) {
            throw ApiException.forbidden("You can only read the reviews you have received.");
        }
        Page<Review> page = reviews.findBySubjectIdOrderByCreatedAtDesc(userId, pageable);
        Map<UUID, User> reviewers = users.findAllById(page.getContent().stream().map(Review::getReviewerId)
                .collect(Collectors.toSet())).stream().collect(Collectors.toMap(User::getId, u -> u));
        return PageResponse.of(page, r -> toDto(r, reviewers));
    }

    private static Map<UUID, User> participants(Mission m) {
        Map<UUID, User> people = new LinkedHashMap<>();
        User donor = m.getReservation().getDonation().getDonor();
        people.put(donor.getId(), donor);
        people.put(m.getCoordinator().getId(), m.getCoordinator());
        if (m.getVolunteer() != null) people.put(m.getVolunteer().getId(), m.getVolunteer());
        return people;
    }

    private static ReviewDto toDto(Review r, Map<UUID, User> people) {
        User reviewer = people.get(r.getReviewerId());
        return new ReviewDto(r.getId(), r.getMissionId(), r.getReviewerId(),
                reviewer == null ? null : reviewer.getFullName(),
                reviewer == null ? null : reviewer.getRole().name(),
                r.getSubjectId(), r.getRating(), r.getComment(), r.getCreatedAt());
    }
}
