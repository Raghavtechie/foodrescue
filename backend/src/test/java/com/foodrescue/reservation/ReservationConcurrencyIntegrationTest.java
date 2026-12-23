package com.foodrescue.reservation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.donation.Donation;
import com.foodrescue.donation.DonationRepository;
import com.foodrescue.reservation.ReservationDtos.ReservationDto;
import com.foodrescue.reservation.ReservationDtos.ReserveRequest;
import com.foodrescue.scheduling.ExpiryJob;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import com.foodrescue.user.UserRepository;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

/**
 * Runs against the real PostgreSQL test database (foodrescue_test), because the guarantees under test
 * (row locks, the conditional stock UPDATE, the unique idempotency index) live in the database.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class ReservationConcurrencyIntegrationTest {

    @Autowired ReservationService reservationService;
    @Autowired ReservationRepository reservations;
    @Autowired DonationRepository donations;
    @Autowired UserRepository users;
    @Autowired ExpiryJob expiryJob;

    @Test
    void manyRequestersRacingForTheSameStockNeverOverbook() throws Exception {
        Donation d = listing(10, Instant.now().plus(Duration.ofHours(3)));
        int threads = 12;
        List<AuthUser> requesters = new ArrayList<>();
        for (int i = 0; i < threads; i++) requesters.add(recipient());

        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger ok = new AtomicInteger();
        List<String> rejections = Collections.synchronizedList(new ArrayList<>());
        List<Future<?>> futures = new ArrayList<>();
        for (AuthUser me : requesters) {
            futures.add(pool.submit(() -> {
                start.await();
                try {
                    reservationService.reserve(me, new ReserveRequest(d.getId(), new BigDecimal("2"), null), key());
                    ok.incrementAndGet();
                } catch (ApiException e) {
                    rejections.add(e.getCode());
                }
                return null;
            }));
        }
        start.countDown();
        for (Future<?> f : futures) f.get(60, TimeUnit.SECONDS);
        pool.shutdown();

        Donation after = donations.findById(d.getId()).orElseThrow();
        assertEquals(5, ok.get(), "exactly 10 / 2 = 5 reservations can succeed");
        assertEquals(threads - 5, rejections.size());
        assertTrue(rejections.stream().allMatch(c -> c.equals("NOT_AVAILABLE") || c.equals("INSUFFICIENT_QUANTITY")), rejections.toString());
        assertEquals(0, after.getAvailableQuantity().signum(), "no stock left and none below zero");
        assertEquals(Donation.Status.FULLY_RESERVED, after.getStatus());
        assertEquals(0, new BigDecimal("10").compareTo(reservations.sumQuantity(d.getId(), ReservationService.ACTIVE)));
    }

    @RepeatedTest(20) // the race depends on timing
    void repeatingTheSameIdempotencyKeyConcurrentlyBooksOnce() throws Exception {
        Donation d = listing(10, Instant.now().plus(Duration.ofHours(3)));
        AuthUser me = recipient();
        String key = key();
        int threads = 6;

        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch start = new CountDownLatch(1);
        Set<UUID> ids = ConcurrentHashMap.newKeySet();
        List<Future<?>> futures = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            futures.add(pool.submit(() -> {
                start.await();
                ReservationDto r = reservationService.reserve(me, new ReserveRequest(d.getId(), new BigDecimal("3"), null), key);
                ids.add(r.id());
                return null;
            }));
        }
        start.countDown();
        for (Future<?> f : futures) f.get(60, TimeUnit.SECONDS);
        pool.shutdown();

        assertEquals(1, ids.size(), "every repeat returns the same reservation");
        assertEquals(0, new BigDecimal("7").compareTo(donations.findById(d.getId()).orElseThrow().getAvailableQuantity()),
                "stock was taken once");
    }

    @Test
    void expiryJobReleasesHoldsAndClosesListingsPastTheirDeadline() {
        // Held reservation on a listing whose deadline has passed: hold released, listing EXPIRED.
        Donation open = listing(10, Instant.now().plus(Duration.ofHours(3)));
        AuthUser me = recipient();
        ReservationDto held = reservationService.reserve(me, new ReserveRequest(open.getId(), new BigDecimal("4"), null), key());
        backdate(open.getId(), held.id());

        // Listing with a completed (delivered) reservation: closed as COMPLETED.
        Donation partlyDelivered = listing(10, Instant.now().plus(Duration.ofHours(3)));
        User requester = users.findById(recipient().id()).orElseThrow();
        Reservation done = new Reservation(partlyDelivered, requester, null, new BigDecimal("5"), key(),
                Instant.now().plus(Duration.ofMinutes(30)), null);
        done.setStatus(Reservation.Status.COMPLETED);
        reservations.saveAndFlush(done);
        backdate(partlyDelivered.getId(), null);

        expiryJob.run();

        assertEquals(Reservation.Status.EXPIRED, reservations.findById(held.id()).orElseThrow().getStatus());
        assertEquals(Donation.Status.EXPIRED, donations.findById(open.getId()).orElseThrow().getStatus());
        assertEquals(Donation.Status.COMPLETED, donations.findById(partlyDelivered.getId()).orElseThrow().getStatus());
    }

    // ------------------------------------------------------------------ fixtures

    private Donation listing(int servings, Instant collectBy) {
        User donor = new User("donor-" + UUID.randomUUID() + "@example.com", "x", "Test Donor", Role.BUSINESS_DONOR);
        donor.setEmailVerified(true);
        users.saveAndFlush(donor);
        Donation d = new Donation(donor, null, false);
        d.setTitle("Test meals");
        d.setCategory(Donation.Category.PREPARED_MEALS);
        d.setFoodType(Donation.FoodType.PREPARED);
        d.setDiet(Donation.Diet.VEG);
        d.setQuantity(new BigDecimal(servings));
        d.setAvailableQuantity(new BigDecimal(servings));
        d.setUnit(Donation.Unit.SERVINGS);
        d.setPreparedAt(Instant.now().minus(Duration.ofHours(1)));
        d.setCollectBy(collectBy);
        d.setStorage(Donation.Storage.ROOM_TEMPERATURE);
        d.setHygieneAttested(true);
        d.setPickupAddress("1 Test Road, Bengaluru");
        d.setCity("Bengaluru");
        d.setLatitude(12.97);
        d.setLongitude(77.59);
        d.setStatus(Donation.Status.AVAILABLE);
        return donations.saveAndFlush(d);
    }

    private AuthUser recipient() {
        User u = new User("recipient-" + UUID.randomUUID() + "@example.com", "x", "Test Recipient", Role.RECIPIENT);
        u.setEmailVerified(true);
        users.saveAndFlush(u);
        return new AuthUser(u.getId(), u.getEmail(), Role.RECIPIENT, true);
    }

    /** Moves the listing's deadline (and optionally a hold's expiry) into the past, as if time had passed. */
    private void backdate(UUID donationId, UUID reservationId) {
        Donation d = donations.findById(donationId).orElseThrow();
        d.setPreparedAt(Instant.now().minus(Duration.ofHours(4)));
        d.setCollectBy(Instant.now().minus(Duration.ofMinutes(1)));
        donations.saveAndFlush(d);
        if (reservationId != null) {
            Reservation r = reservations.findById(reservationId).orElseThrow();
            r.setExpiresAt(Instant.now().minus(Duration.ofMinutes(1)));
            reservations.saveAndFlush(r);
        }
    }

    private static String key() {
        return UUID.randomUUID().toString();
    }
}
