package com.foodrescue.complaint;

import java.util.Collection;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ComplaintRepository extends JpaRepository<Complaint, UUID> {

    Page<Complaint> findByReporterIdOrderByCreatedAtDesc(UUID reporterId, Pageable pageable);

    long countByReporterIdAndStatusIn(UUID reporterId, Collection<Complaint.Status> statuses);

    long countByStatus(Complaint.Status status);

    long countBySubjectUserIdAndStatus(UUID subjectUserId, Complaint.Status status);

    @Query(value = """
            select c from Complaint c
            where (:status is null or c.status = :status)
              and (:category is null or c.category = :category)
            order by c.createdAt desc
            """,
           countQuery = """
            select count(c) from Complaint c
            where (:status is null or c.status = :status)
              and (:category is null or c.category = :category)
            """)
    Page<Complaint> search(@Param("status") Complaint.Status status,
                           @Param("category") Complaint.Category category, Pageable pageable);
}
