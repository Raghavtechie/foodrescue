package com.foodrescue.donation;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "safety_records")
public class SafetyRecord {
    public enum Outcome { PASS, WARN, FAIL, REVIEW }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "donation_id", nullable = false)
    private UUID donationId;

    @Column(name = "check_code", nullable = false, length = 40)
    private String checkCode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Outcome outcome;

    @Column(nullable = false, length = 500)
    private String message;

    @Column(name = "reviewer_id")
    private UUID reviewerId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected SafetyRecord() {}

    public SafetyRecord(UUID donationId, String checkCode, Outcome outcome, String message, UUID reviewerId) {
        this.donationId = donationId;
        this.checkCode = checkCode;
        this.outcome = outcome;
        this.message = message;
        this.reviewerId = reviewerId;
    }

    public Long getId() { return id; }
    public UUID getDonationId() { return donationId; }
    public String getCheckCode() { return checkCode; }
    public Outcome getOutcome() { return outcome; }
    public String getMessage() { return message; }
    public UUID getReviewerId() { return reviewerId; }
    public Instant getCreatedAt() { return createdAt; }
}
