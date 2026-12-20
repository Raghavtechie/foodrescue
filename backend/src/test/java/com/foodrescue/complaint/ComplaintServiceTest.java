package com.foodrescue.complaint;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.foodrescue.audit.AuditService;
import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.complaint.ComplaintService.CloseRequest;
import com.foodrescue.complaint.ComplaintService.FileRequest;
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
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class ComplaintServiceTest {

    private final ComplaintRepository complaints = mock(ComplaintRepository.class);
    private final DonationRepository donations = mock(DonationRepository.class);
    private final ReservationRepository reservations = mock(ReservationRepository.class);
    private final MissionRepository missions = mock(MissionRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final AuditService audit = mock(AuditService.class);
    private final ComplaintService service = new ComplaintService(complaints, donations, reservations, missions, users,
            notifications, audit);

    private final UUID donorId = UUID.randomUUID();
    private final UUID requesterId = UUID.randomUUID();
    private final UUID volunteerId = UUID.randomUUID();
    private final UUID outsiderId = UUID.randomUUID();
    private final UUID donationId = UUID.randomUUID();
    private static final String TEXT = "The food did not match the description at all.";

    @BeforeEach
    void listingWithThreeParticipants() {
        Donation d = mock(Donation.class);
        User donor = user(donorId);
        when(d.getId()).thenReturn(donationId);
        when(d.getDonor()).thenReturn(donor);
        when(donations.findById(donationId)).thenReturn(Optional.of(d));

        Reservation r = mock(Reservation.class);
        User requester = user(requesterId);
        when(r.getRequester()).thenReturn(requester);
        when(reservations.findByDonationId(donationId)).thenReturn(List.of(r));

        Mission m = mock(Mission.class);
        User volunteer = user(volunteerId);
        when(m.getVolunteer()).thenReturn(volunteer);
        when(missions.findByDonationId(donationId)).thenReturn(List.of(m));

        when(complaints.save(any(Complaint.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void participantCanReportAnotherParticipant() {
        var dto = service.file(me(requesterId), new FileRequest(Complaint.Category.NO_SHOW, TEXT, donationId, volunteerId));
        assertEquals("OPEN", dto.status());
        assertEquals(volunteerId, dto.subjectUserId());
        verify(audit).record(eq(requesterId), eq("COMPLAINT_FILED"), eq("complaint"), any(), eq("NO_SHOW"));
    }

    @Test
    void outsiderCannotReportAListing() {
        ApiException e = assertThrows(ApiException.class, () ->
                service.file(me(outsiderId), new FileRequest(Complaint.Category.FOOD_SAFETY, TEXT, donationId, null)));
        assertEquals(HttpStatus.FORBIDDEN, e.getStatus());
        verify(complaints, never()).save(any());
    }

    @Test
    void complaintAboutAPersonNeedsAListing() {
        ApiException e = assertThrows(ApiException.class, () ->
                service.file(me(requesterId), new FileRequest(Complaint.Category.BEHAVIOUR, TEXT, null, donorId)));
        assertEquals("DONATION_REQUIRED", e.getCode());
    }

    @Test
    void subjectMustHaveBeenInvolved() {
        ApiException e = assertThrows(ApiException.class, () ->
                service.file(me(requesterId), new FileRequest(Complaint.Category.FRAUD, TEXT, donationId, outsiderId)));
        assertEquals("INVALID_SUBJECT", e.getCode());
    }

    @Test
    void cannotReportYourself() {
        ApiException e = assertThrows(ApiException.class, () ->
                service.file(me(donorId), new FileRequest(Complaint.Category.OTHER, TEXT, donationId, donorId)));
        assertEquals("INVALID_SUBJECT", e.getCode());
    }

    @Test
    void openComplaintsAreCapped() {
        when(complaints.countByReporterIdAndStatusIn(eq(requesterId), anyCollection()))
                .thenReturn((long) ComplaintService.MAX_OPEN_PER_REPORTER);
        ApiException e = assertThrows(ApiException.class, () ->
                service.file(me(requesterId), new FileRequest(Complaint.Category.OTHER, TEXT, donationId, null)));
        assertEquals("TOO_MANY_OPEN_COMPLAINTS", e.getCode());
    }

    @Test
    void closingTellsTheReporterAndCannotHappenTwice() {
        Complaint c = new Complaint(requesterId, donationId, null, Complaint.Category.OTHER, TEXT);
        UUID id = UUID.randomUUID();
        when(complaints.findById(id)).thenReturn(Optional.of(c));
        UUID admin = UUID.randomUUID();

        assertThrows(ApiException.class, () -> service.close(admin, id, new CloseRequest(Complaint.Status.IN_REVIEW, "x")));
        var dto = service.close(admin, id, new CloseRequest(Complaint.Status.DISMISSED, "Not enough information."));
        assertEquals("DISMISSED", dto.status());
        verify(notifications).notify(eq(requesterId), eq(Notification.Type.COMPLAINT_UPDATE), any(), eq("Not enough information."), any());

        ApiException again = assertThrows(ApiException.class,
                () -> service.close(admin, id, new CloseRequest(Complaint.Status.RESOLVED, "Late change.")));
        assertEquals("INVALID_STATE", again.getCode());
    }

    @Test
    void reporterSeesOwnComplaintButOthersDoNot() {
        Complaint c = new Complaint(requesterId, donationId, null, Complaint.Category.OTHER, TEXT);
        UUID id = UUID.randomUUID();
        when(complaints.findById(id)).thenReturn(Optional.of(c));
        assertEquals(requesterId, service.get(me(requesterId), id).reporterId());
        assertThrows(ApiException.class, () -> service.get(me(donorId), id));
        assertEquals(requesterId, service.get(new AuthUser(UUID.randomUUID(), "a@x.in", Role.ADMIN, true), id).reporterId());
    }

    @Test
    void entityStateMachine() {
        Complaint c = new Complaint(requesterId, null, null, Complaint.Category.OTHER, TEXT);
        c.startReview();
        assertEquals(Complaint.Status.IN_REVIEW, c.getStatus());
        assertThrows(IllegalStateException.class, c::startReview);
        c.close(Complaint.Status.RESOLVED, "Done", UUID.randomUUID(), Instant.now());
        assertThrows(IllegalStateException.class, () -> c.close(Complaint.Status.DISMISSED, "x", null, Instant.now()));
    }

    private static AuthUser me(UUID id) {
        return new AuthUser(id, "someone@example.com", Role.NGO, true);
    }

    private static User user(UUID id) {
        User u = mock(User.class);
        when(u.getId()).thenReturn(id);
        return u;
    }
}
