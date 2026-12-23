package com.foodrescue.scheduling;

import com.foodrescue.config.AppProperties;
import com.foodrescue.donation.Donation;
import com.foodrescue.donation.DonationRepository;
import com.foodrescue.mission.MissionService;
import com.foodrescue.notification.Notification;
import com.foodrescue.notification.NotificationService;
import com.foodrescue.reservation.ReservationService;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Runs every minute (fixed delay, so runs never overlap in one instance). Order matters:
 * 1. release reservation holds that were never confirmed,
 * 2. expire missions that were not collected before the deadline (this ends their reservations),
 * 3. close listings past their deadline once no reservation is active.
 * Every item gets its own transaction and every statement re-checks its condition, so a failure skips only that
 * item and running the job twice (or on two servers) does no harm.
 * The public demo runs it hourly instead, so its free serverless database can sleep in between.
 */
@Component
public class ExpiryJob {
    private static final Logger log = LoggerFactory.getLogger(ExpiryJob.class);

    static final Duration DEMO_INTERVAL = Duration.ofHours(1);

    private final AppProperties props;
    private final ReservationService reservationService;
    private final MissionService missionService;
    private final DonationRepository donations;
    private final NotificationService notifications;
    private final TransactionTemplate tx;
    private Instant nextDemoRun = Instant.MIN;

    public ExpiryJob(AppProperties props, ReservationService reservationService, MissionService missionService, DonationRepository donations,
                     NotificationService notifications, TransactionTemplate tx) {
        this.props = props;
        this.reservationService = reservationService;
        this.missionService = missionService;
        this.donations = donations;
        this.notifications = notifications;
        this.tx = tx;
    }

    @Scheduled(fixedDelayString = "${app.jobs.expiry-delay-ms:60000}", initialDelayString = "${app.jobs.expiry-initial-delay-ms:30000}")
    void tick() {
        tick(Instant.now());
    }

    /** Returns whether the job ran. */
    boolean tick(Instant now) {
        if (props.demoEnabled()) {
            if (now.isBefore(nextDemoRun)) return false;
            nextDemoRun = now.plus(DEMO_INTERVAL);
        }
        run();
        return true;
    }

    public void run() {
        int holds = safely("release expired holds", reservationService::releaseExpiredHolds);
        int missions = safely("expire missions", this::expireMissions);
        int listings = safely("close listings", this::closeListings);
        if (holds + missions + listings > 0) {
            log.info("Expiry job: {} holds released, {} missions expired, {} listings closed", holds, missions, listings);
        }
    }

    int expireMissions() {
        int n = 0;
        for (UUID id : missionService.missionsPastDeadline()) {
            try {
                if (missionService.expireMission(id)) n++;
            } catch (RuntimeException e) {
                log.warn("Could not expire mission {}: {}", id, e.toString());
            }
        }
        return n;
    }

    int closeListings() {
        int n = 0;
        for (UUID id : donations.findOpenPastDeadline(Instant.now())) {
            try {
                Boolean closed = tx.execute(s -> closeListing(id));
                if (Boolean.TRUE.equals(closed)) n++;
            } catch (RuntimeException e) {
                log.warn("Could not close listing {}: {}", id, e.toString());
            }
        }
        return n;
    }

    private boolean closeListing(UUID id) {
        if (donations.closeIfPastDeadline(id) != 1) return false;
        // The update cleared the persistence context, so this reads the new status.
        Donation d = donations.findById(id).orElseThrow();
        boolean completed = d.getStatus() == Donation.Status.COMPLETED;
        notifications.notify(d.getDonor().getId(), Notification.Type.LISTING_CLOSED,
                completed ? "Listing completed" : "Listing expired",
                completed ? d.getTitle() + " has closed. Thank you, your food reached people who needed it."
                          : d.getTitle() + " passed its collection time without being picked up, so it has been closed.",
                "/dashboard/donations/" + id);
        return true;
    }

    private int safely(String what, java.util.function.IntSupplier step) {
        try {
            return step.getAsInt();
        } catch (RuntimeException e) {
            log.error("Expiry job step failed: {}", what, e);
            return 0;
        }
    }
}
