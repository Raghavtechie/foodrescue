package com.foodrescue.organization;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrganizationRepository extends JpaRepository<Organization, UUID> {
    Optional<Organization> findByOwnerId(UUID ownerId);

    long countByTypeAndVerificationStatus(OrganizationType type, VerificationStatus status);

    long countByVerificationStatus(VerificationStatus status);

    List<Organization> findByTypeAndVerificationStatus(OrganizationType type, VerificationStatus status);

    @Query(value = """
            select o from Organization o join fetch o.owner
            where (:type is null or o.type = :type)
              and (:status is null or o.verificationStatus = :status)
            order by o.createdAt desc
            """,
           countQuery = """
            select count(o) from Organization o
            where (:type is null or o.type = :type)
              and (:status is null or o.verificationStatus = :status)
            """)
    Page<Organization> search(@Param("type") OrganizationType type,
                              @Param("status") VerificationStatus status, Pageable pageable);
}
