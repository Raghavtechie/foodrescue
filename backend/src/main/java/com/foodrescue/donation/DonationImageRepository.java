package com.foodrescue.donation;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DonationImageRepository extends JpaRepository<DonationImage, UUID> {
    List<DonationImage> findByDonationIdOrderByCreatedAtAsc(UUID donationId);

    List<DonationImage> findByDonationIdIn(Collection<UUID> donationIds);

    long countByDonationId(UUID donationId);
}
