package com.foodrescue.review;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReviewRepository extends JpaRepository<Review, UUID> {

    boolean existsByMissionIdAndReviewerIdAndSubjectId(UUID missionId, UUID reviewerId, UUID subjectId);

    List<Review> findByMissionIdOrderByCreatedAtAsc(UUID missionId);

    Page<Review> findBySubjectIdOrderByCreatedAtDesc(UUID subjectId, Pageable pageable);

    /** [count, average] of the ratings a user has received; average is null when count is 0. */
    @Query("select count(r), avg(r.rating) from Review r where r.subjectId = :subjectId")
    List<Object[]> summary(@Param("subjectId") UUID subjectId);
}
