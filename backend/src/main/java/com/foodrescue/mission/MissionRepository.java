package com.foodrescue.mission;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MissionRepository extends JpaRepository<Mission, UUID> {

    String FETCH = " join fetch m.reservation r join fetch r.donation d join fetch d.donor join fetch m.coordinator left join fetch m.volunteer ";

    Optional<Mission> findByReservationId(UUID reservationId);

    @Query("select m from Mission m" + FETCH + "where m.id = :id")
    Optional<Mission> findDetailed(@Param("id") UUID id);

    @Query(value = "select m from Mission m" + FETCH + "where m.volunteer.id = :volunteerId and m.status in :statuses order by m.updatedAt desc",
           countQuery = "select count(m) from Mission m where m.volunteer.id = :volunteerId and m.status in :statuses")
    Page<Mission> findForVolunteer(@Param("volunteerId") UUID volunteerId,
                                   @Param("statuses") Collection<MissionStatus> statuses, Pageable pageable);

    @Query(value = "select m from Mission m" + FETCH + "where m.coordinator.id = :coordinatorId and m.status in :statuses order by m.updatedAt desc",
           countQuery = "select count(m) from Mission m where m.coordinator.id = :coordinatorId and m.status in :statuses")
    Page<Mission> findForCoordinator(@Param("coordinatorId") UUID coordinatorId,
                                     @Param("statuses") Collection<MissionStatus> statuses, Pageable pageable);

    /** Open missions waiting for a volunteer (not self-pickup). */
    @Query("select m from Mission m" + FETCH + "where m.status = com.foodrescue.mission.MissionStatus.PENDING and m.selfPickup = false and d.collectBy > :now")
    List<Mission> findOpen(@Param("now") Instant now);

    @Query(value = "select m from Mission m" + FETCH + "where (:status is null or m.status = :status) order by m.updatedAt desc",
           countQuery = "select count(m) from Mission m where (:status is null or m.status = :status)")
    Page<Mission> search(@Param("status") MissionStatus status, Pageable pageable);

    @Query("select m from Mission m" + FETCH + "where d.id = :donationId")
    List<Mission> findByDonationId(@Param("donationId") UUID donationId);

    /** Missions not yet collected whose donation deadline has passed. */
    @Query("select m from Mission m" + FETCH + "where m.status in (com.foodrescue.mission.MissionStatus.PENDING, com.foodrescue.mission.MissionStatus.ASSIGNED) and d.collectBy <= :now")
    List<Mission> findUncollectedPastDeadline(@Param("now") Instant now);

    long countByVolunteerIdAndStatusIn(UUID volunteerId, Collection<MissionStatus> statuses);

    long countByStatus(MissionStatus status);

    @Query("select count(distinct m.volunteer.id) from Mission m where m.volunteer is not null and m.updatedAt >= :since")
    long countActiveVolunteers(@Param("since") Instant since);

    @Query("select m from Mission m where m.assignedAt is not null and m.collectedAt is not null")
    List<Mission> findWithPickupTimes();

    @Query("select m from Mission m join fetch m.coordinator where m.status in :statuses")
    List<Mission> findByStatusIn(@Param("statuses") Collection<MissionStatus> statuses);

    boolean existsByReservationDonationIdAndVolunteerId(UUID donationId, UUID volunteerId);
}
