package com.foodrescue.complaint;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** A report about a listing or a user. Only admins change its status; the reporter is told the outcome. */
@Entity
@Table(name = "complaints")
public class Complaint {

    public enum Category { FOOD_SAFETY, MISREPRESENTATION, NO_SHOW, BEHAVIOUR, FRAUD, OTHER }

    public enum Status {
        OPEN, IN_REVIEW, RESOLVED, DISMISSED;

        public boolean isClosed() { return this == RESOLVED || this == DISMISSED; }
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "reporter_id", nullable = false, updatable = false) private UUID reporterId;
    @Column(name = "donation_id", updatable = false) private UUID donationId;
    @Column(name = "subject_user_id", updatable = false) private UUID subjectUserId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30, updatable = false)
    private Category category;

    @Column(nullable = false, length = 2000, updatable = false) private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.OPEN;

    @Column(length = 1000) private String resolution;
    @Column(name = "resolved_by") private UUID resolvedBy;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt = Instant.now();
    @Column(name = "resolved_at") private Instant resolvedAt;

    protected Complaint() {}

    public Complaint(UUID reporterId, UUID donationId, UUID subjectUserId, Category category, String description) {
        this.reporterId = reporterId;
        this.donationId = donationId;
        this.subjectUserId = subjectUserId;
        this.category = category;
        this.description = description;
    }

    public void startReview() {
        if (status != Status.OPEN) throw new IllegalStateException("Only an open complaint can be put in review");
        status = Status.IN_REVIEW;
    }

    public void close(Status outcome, String resolution, UUID adminId, Instant now) {
        if (!outcome.isClosed()) throw new IllegalArgumentException("Outcome must be RESOLVED or DISMISSED");
        if (status.isClosed()) throw new IllegalStateException("This complaint is already closed");
        this.status = outcome;
        this.resolution = resolution;
        this.resolvedBy = adminId;
        this.resolvedAt = now;
    }

    public UUID getId() { return id; }
    public UUID getReporterId() { return reporterId; }
    public UUID getDonationId() { return donationId; }
    public UUID getSubjectUserId() { return subjectUserId; }
    public Category getCategory() { return category; }
    public String getDescription() { return description; }
    public Status getStatus() { return status; }
    public String getResolution() { return resolution; }
    public UUID getResolvedBy() { return resolvedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getResolvedAt() { return resolvedAt; }
}
