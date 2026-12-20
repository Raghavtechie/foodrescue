package com.foodrescue.analytics;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ImpactRecordRepository extends JpaRepository<ImpactRecord, Long> {
    boolean existsByMissionId(UUID missionId);

    List<ImpactRecord> findByOrganizationId(UUID organizationId);

    List<ImpactRecord> findByDonorId(UUID donorId);

    List<ImpactRecord> findByRecipientId(UUID recipientId);

    List<ImpactRecord> findByDeliveredAtAfter(Instant after);
}
