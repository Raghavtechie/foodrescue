package com.foodrescue.donation;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SafetyRecordRepository extends JpaRepository<SafetyRecord, Long> {
    List<SafetyRecord> findByDonationIdOrderByIdAsc(UUID donationId);

    void deleteByDonationIdAndReviewerIdIsNull(UUID donationId);
}
