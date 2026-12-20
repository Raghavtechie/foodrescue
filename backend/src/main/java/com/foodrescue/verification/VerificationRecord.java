package com.foodrescue.verification;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** An immutable record of a human verification or review decision. */
@Entity
@Table(name = "verification_records")
public class VerificationRecord {
    public enum SubjectType { ORGANIZATION, VOLUNTEER, DONATION }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "subject_type", nullable = false, length = 20)
    private SubjectType subjectType;

    @Column(name = "subject_id", nullable = false)
    private UUID subjectId;

    @Column(nullable = false, length = 20)
    private String decision;

    @Column(name = "reviewer_id")
    private UUID reviewerId;

    @Column(length = 1000)
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected VerificationRecord() {}

    public VerificationRecord(SubjectType subjectType, UUID subjectId, String decision, UUID reviewerId, String notes) {
        this.subjectType = subjectType;
        this.subjectId = subjectId;
        this.decision = decision;
        this.reviewerId = reviewerId;
        this.notes = notes;
    }

    public Long getId() { return id; }
    public SubjectType getSubjectType() { return subjectType; }
    public UUID getSubjectId() { return subjectId; }
    public String getDecision() { return decision; }
    public UUID getReviewerId() { return reviewerId; }
    public String getNotes() { return notes; }
    public Instant getCreatedAt() { return createdAt; }
}
