package com.foodrescue.donation;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "donation_images")
public class DonationImage {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "donation_id", nullable = false)
    private UUID donationId;

    @Column(name = "stored_name", nullable = false, length = 80)
    private String storedName;

    @Column(name = "content_type", nullable = false, length = 40)
    private String contentType;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected DonationImage() {}

    public DonationImage(UUID donationId, String storedName, String contentType, long sizeBytes) {
        this.donationId = donationId;
        this.storedName = storedName;
        this.contentType = contentType;
        this.sizeBytes = sizeBytes;
    }

    public UUID getId() { return id; }
    public UUID getDonationId() { return donationId; }
    public String getStoredName() { return storedName; }
    public String getContentType() { return contentType; }
}
