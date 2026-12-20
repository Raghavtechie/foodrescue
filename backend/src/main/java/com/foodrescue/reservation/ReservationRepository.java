package com.foodrescue.reservation;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface ReservationRepository extends JpaRepository<Reservation, UUID> {

    Optional<Reservation> findByRequesterIdAndIdempotencyKey(UUID requesterId, String idempotencyKey);

    @Query(value = """
            select r from Reservation r join fetch r.donation d join fetch d.donor
            where r.requester.id = :requesterId
              and r.status in :statuses
            order by r.createdAt desc
            """,
           countQuery = "select count(r) from Reservation r where r.requester.id = :requesterId and r.status in :statuses")
    Page<Reservation> findForRequester(@Param("requesterId") UUID requesterId,
                                       @Param("statuses") Collection<Reservation.Status> statuses, Pageable pageable);

    @Query("select r from Reservation r join fetch r.requester where r.donation.id = :donationId order by r.createdAt desc")
    List<Reservation> findByDonationId(@Param("donationId") UUID donationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Reservation r where r.id = :id")
    Optional<Reservation> findByIdForUpdate(@Param("id") UUID id);

    @Query("select r.id from Reservation r where r.status = com.foodrescue.reservation.Reservation.Status.HELD and r.expiresAt <= :now")
    List<UUID> findHeldExpired(@Param("now") Instant now);

    boolean existsByDonationIdAndRequesterIdAndStatusIn(UUID donationId, UUID requesterId, Collection<Reservation.Status> statuses);

    long countByDonationIdAndStatusIn(UUID donationId, Collection<Reservation.Status> statuses);

    /** Quantity this organization has taken today (for remaining daily capacity), in listing units with weights. */
    @Query("""
            select r from Reservation r join fetch r.donation
            where r.requester.id = :requesterId and r.createdAt >= :since
              and r.status in (com.foodrescue.reservation.Reservation.Status.HELD,
                               com.foodrescue.reservation.Reservation.Status.CONFIRMED,
                               com.foodrescue.reservation.Reservation.Status.COMPLETED)
            """)
    List<Reservation> findCountingTowardCapacity(@Param("requesterId") UUID requesterId, @Param("since") Instant since);

    @Query("select coalesce(sum(r.quantity), 0) from Reservation r where r.donation.id = :donationId and r.status in :statuses")
    BigDecimal sumQuantity(@Param("donationId") UUID donationId, @Param("statuses") Collection<Reservation.Status> statuses);

    @Query("""
            select r from Reservation r join fetch r.donation d
            where r.createdAt >= :since
              and r.status in (com.foodrescue.reservation.Reservation.Status.CONFIRMED,
                               com.foodrescue.reservation.Reservation.Status.COMPLETED)
              and (:requesterId is null or r.requester.id = :requesterId)
            """)
    List<Reservation> findForDemand(@Param("since") Instant since, @Param("requesterId") UUID requesterId);
}
