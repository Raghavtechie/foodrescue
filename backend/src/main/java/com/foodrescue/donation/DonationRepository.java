package com.foodrescue.donation;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DonationRepository extends JpaRepository<Donation, UUID>, JpaSpecificationExecutor<Donation> {

    Page<Donation> findByDonorIdOrderByCreatedAtDesc(UUID donorId, Pageable pageable);

    List<Donation> findByDonorIdAndCreatedAtAfter(UUID donorId, Instant after);

    Page<Donation> findByStatusOrderByCreatedAtAsc(Donation.Status status, Pageable pageable);

    long countByStatusNot(Donation.Status status);

    long countByStatus(Donation.Status status);

    /** Used by the public demo to tell whether a sample listing still has a live copy. */
    boolean existsByDonorIdAndTitleAndStatusInAndCollectByAfter(UUID donorId, String title,
                                                              java.util.Collection<Donation.Status> statuses, Instant after);

    @Query("select count(distinct d.donor.id) from Donation d where d.createdAt >= :since")
    long countActiveDonors(@Param("since") Instant since);

    /**
     * Takes stock atomically. The WHERE clause re-checks status, deadline and stock inside the same
     * statement, so two concurrent requests can never both take the last units (PostgreSQL row lock).
     * Returns 1 on success, 0 if the stock was not available.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE donations
               SET available_quantity = available_quantity - :qty,
                   status = CASE WHEN available_quantity - :qty = 0 THEN 'FULLY_RESERVED' ELSE status END,
                   version = version + 1,
                   updated_at = now()
             WHERE id = :id
               AND status = 'AVAILABLE'
               AND collect_by > now()
               AND available_quantity >= :qty
            """, nativeQuery = true)
    int takeStock(@Param("id") UUID id, @Param("qty") BigDecimal qty);

    /** Returns stock from a released reservation; re-opens the listing only if it is still before its deadline. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE donations
               SET available_quantity = LEAST(quantity, available_quantity + :qty),
                   status = CASE WHEN status = 'FULLY_RESERVED' AND collect_by > now() THEN 'AVAILABLE' ELSE status END,
                   version = version + 1,
                   updated_at = now()
             WHERE id = :id
            """, nativeQuery = true)
    int returnStock(@Param("id") UUID id, @Param("qty") BigDecimal qty);

    /** Listings still open (or fully reserved) whose collection deadline has passed. */
    @Query("""
            select d.id from Donation d
            where d.status in (com.foodrescue.donation.Donation.Status.PENDING_REVIEW,
                               com.foodrescue.donation.Donation.Status.AVAILABLE,
                               com.foodrescue.donation.Donation.Status.FULLY_RESERVED)
              and d.collectBy <= :now
            """)
    List<UUID> findOpenPastDeadline(@Param("now") Instant now);

    /**
     * Closes a listing after its deadline: COMPLETED if any of it was delivered, otherwise EXPIRED.
     * Re-checks everything in the same statement, and waits while a reservation is still active (a pickup
     * under way finishes first; held reservations time out on their own). Returns 1 if the listing was closed.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE donations d
               SET status = CASE WHEN EXISTS (SELECT 1 FROM reservations r
                                               WHERE r.donation_id = d.id AND r.status = 'COMPLETED')
                                 THEN 'COMPLETED' ELSE 'EXPIRED' END,
                   version = version + 1,
                   updated_at = now()
             WHERE d.id = :id
               AND d.status IN ('PENDING_REVIEW', 'AVAILABLE', 'FULLY_RESERVED')
               AND d.collect_by <= now()
               AND NOT EXISTS (SELECT 1 FROM reservations r
                                WHERE r.donation_id = d.id AND r.status IN ('HELD', 'CONFIRMED'))
            """, nativeQuery = true)
    int closeIfPastDeadline(@Param("id") UUID id);
}
