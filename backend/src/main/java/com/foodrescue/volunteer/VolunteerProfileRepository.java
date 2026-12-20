package com.foodrescue.volunteer;

import com.foodrescue.organization.VerificationStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VolunteerProfileRepository extends JpaRepository<VolunteerProfile, UUID> {

    @Query("""
            select v from VolunteerProfile v join fetch v.user u
            where v.verificationStatus = com.foodrescue.organization.VerificationStatus.VERIFIED
              and v.acceptingMissions = true
              and u.status = com.foodrescue.user.UserStatus.ACTIVE
              and u.latitude is not null and u.longitude is not null
            """)
    List<VolunteerProfile> findDispatchable();

    @Query(value = """
            select v from VolunteerProfile v join fetch v.user
            where (:status is null or v.verificationStatus = :status)
            order by v.updatedAt desc
            """,
           countQuery = "select count(v) from VolunteerProfile v where (:status is null or v.verificationStatus = :status)")
    Page<VolunteerProfile> search(@Param("status") VerificationStatus status, Pageable pageable);

    long countByVerificationStatus(VerificationStatus status);
}
