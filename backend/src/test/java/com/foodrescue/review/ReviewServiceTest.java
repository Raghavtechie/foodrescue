package com.foodrescue.review;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.RETURNS_DEEP_STUBS;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.foodrescue.audit.AuditService;
import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.mission.Mission;
import com.foodrescue.mission.MissionRepository;
import com.foodrescue.mission.MissionStatus;
import com.foodrescue.review.ReviewService.ReviewRequest;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import com.foodrescue.user.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ReviewServiceTest {

    private final ReviewRepository reviews = mock(ReviewRepository.class);
    private final MissionRepository missions = mock(MissionRepository.class);
    private final ReviewService service = new ReviewService(reviews, missions, mock(UserRepository.class), mock(AuditService.class));

    private final UUID missionId = UUID.randomUUID();
    private final User donor = user(Role.BUSINESS_DONOR);
    private final User coordinator = user(Role.NGO);
    private final User volunteer = user(Role.VOLUNTEER);
    private Mission mission;

    @BeforeEach
    void deliveredMission() {
        mission = mock(Mission.class, RETURNS_DEEP_STUBS);
        when(mission.getReservation().getDonation().getDonor()).thenReturn(donor);
        when(mission.getCoordinator()).thenReturn(coordinator);
        when(mission.getVolunteer()).thenReturn(volunteer);
        when(mission.getStatus()).thenReturn(MissionStatus.DELIVERED);
        when(mission.getDeliveredAt()).thenReturn(Instant.now().minus(Duration.ofDays(1)));
        when(missions.findDetailed(missionId)).thenReturn(Optional.of(mission));
        when(reviews.saveAndFlush(any(Review.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void participantCanRateAnotherParticipant() {
        var dto = service.create(me(coordinator), missionId, new ReviewRequest(volunteer.getId(), 5, "  Great  "));
        assertEquals(5, dto.rating());
        assertEquals("Great", dto.comment());
    }

    @Test
    void outsiderGetsNotFound() {
        AuthUser stranger = new AuthUser(UUID.randomUUID(), "x@example.com", Role.NGO, true);
        assertEquals("NOT_FOUND", code(() -> service.create(stranger, missionId, new ReviewRequest(volunteer.getId(), 5, null))));
    }

    @Test
    void onlyAfterDelivery() {
        when(mission.getStatus()).thenReturn(MissionStatus.COLLECTED);
        assertEquals("NOT_DELIVERED", code(() -> service.create(me(donor), missionId, new ReviewRequest(volunteer.getId(), 4, null))));
    }

    @Test
    void windowClosesAfter14Days() {
        when(mission.getDeliveredAt()).thenReturn(Instant.now().minus(ReviewService.REVIEW_WINDOW).minusSeconds(60));
        assertEquals("REVIEW_WINDOW_CLOSED", code(() -> service.create(me(donor), missionId, new ReviewRequest(volunteer.getId(), 4, null))));
    }

    @Test
    void notYourselfAndNotOutsiders() {
        assertEquals("INVALID_SUBJECT", code(() -> service.create(me(donor), missionId, new ReviewRequest(donor.getId(), 5, null))));
        assertEquals("INVALID_SUBJECT", code(() -> service.create(me(donor), missionId, new ReviewRequest(UUID.randomUUID(), 5, null))));
    }

    @Test
    void oncePerPair() {
        when(reviews.existsByMissionIdAndReviewerIdAndSubjectId(missionId, donor.getId(), volunteer.getId())).thenReturn(true);
        assertEquals("ALREADY_REVIEWED", code(() -> service.create(me(donor), missionId, new ReviewRequest(volunteer.getId(), 3, null))));
    }

    @Test
    void ratingMustBeOneToFive() {
        assertThrows(IllegalArgumentException.class, () -> new Review(missionId, donor.getId(), volunteer.getId(), 6, null));
        assertThrows(IllegalArgumentException.class, () -> new Review(missionId, donor.getId(), volunteer.getId(), 0, null));
    }

    private static String code(Runnable r) {
        return assertThrows(ApiException.class, r::run).getCode();
    }

    private static AuthUser me(User u) {
        return new AuthUser(u.getId(), "me@example.com", u.getRole(), true);
    }

    private static User user(Role role) {
        User u = mock(User.class);
        UUID id = UUID.randomUUID();
        when(u.getId()).thenReturn(id);
        when(u.getRole()).thenReturn(role);
        when(u.getFullName()).thenReturn(role.name());
        return u;
    }
}
