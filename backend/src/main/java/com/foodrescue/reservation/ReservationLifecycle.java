package com.foodrescue.reservation;

import com.foodrescue.common.ApiException;
import com.foodrescue.donation.DonationRepository;
import com.foodrescue.mission.Mission;
import com.foodrescue.mission.MissionEvent;
import com.foodrescue.mission.MissionEventRepository;
import com.foodrescue.mission.MissionRepository;
import com.foodrescue.mission.MissionStatus;
import com.foodrescue.notification.Notification;
import com.foodrescue.notification.NotificationService;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Shared low-level reservation state changes used by donations, reservations, missions and the
 * expiry job. Ending an active reservation returns its stock to the listing exactly once
 * (guarded by a row lock and a status check) and cancels any mission that has not collected food.
 */
@Component
public class ReservationLifecycle {
    private final ReservationRepository reservations;
    private final ReservationEventRepository events;
    private final DonationRepository donations;
    private final MissionRepository missions;
    private final MissionEventRepository missionEvents;
    private final NotificationService notifications;

    public ReservationLifecycle(ReservationRepository reservations, ReservationEventRepository events,
                                DonationRepository donations, MissionRepository missions,
                                MissionEventRepository missionEvents, NotificationService notifications) {
        this.reservations = reservations;
        this.events = events;
        this.donations = donations;
        this.missions = missions;
        this.missionEvents = missionEvents;
        this.notifications = notifications;
    }

    public void record(Reservation r, Reservation.Status from, UUID actorId, String note) {
        events.save(new ReservationEvent(r.getId(), from == null ? null : from.name(), r.getStatus().name(), actorId, note));
    }

    /**
     * Ends an active reservation with {@code endStatus} (CANCELLED, EXPIRED or RELEASED) and returns its stock.
     * Returns false if it had already ended, in which case nothing changes.
     *
     * @param force when true (deadline passed), a mission that only started pickup is failed rather than refused
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean end(UUID reservationId, Reservation.Status endStatus, UUID actorId, String note, boolean force) {
        Reservation r = reservations.findByIdForUpdate(reservationId).orElse(null);
        if (r == null || !r.getStatus().isActive()) return false;

        Mission mission = missions.findByReservationId(r.getId()).orElse(null);
        if (mission != null && !mission.getStatus().isTerminal()) {
            MissionStatus before = mission.getStatus();
            MissionStatus target;
            if (before.isPastPickup()) {
                throw ApiException.conflict("ALREADY_COLLECTED", "This food has already been collected and cannot be cancelled.");
            } else if (before == MissionStatus.PICKUP_STARTED) {
                if (!force) {
                    throw ApiException.conflict("PICKUP_IN_PROGRESS", "A volunteer is on the way to collect this food.");
                }
                target = MissionStatus.FAILED;
            } else {
                target = MissionStatus.CANCELLED;
            }
            mission.transition(target, Instant.now());
            mission.setFailureReason(note);
            missionEvents.save(new MissionEvent(mission.getId(), before.name(), target.name(), actorId, note));
            if (mission.getVolunteer() != null) {
                notifications.notify(mission.getVolunteer().getId(), Notification.Type.CANCELLATION,
                        "Mission cancelled", note, "/dashboard/missions/" + mission.getId());
            }
        }

        Reservation.Status from = r.getStatus();
        r.setStatus(endStatus);
        reservations.saveAndFlush(r);
        record(r, from, actorId, note);
        donations.returnStock(r.getDonation().getId(), r.getQuantity());
        return true;
    }
}
