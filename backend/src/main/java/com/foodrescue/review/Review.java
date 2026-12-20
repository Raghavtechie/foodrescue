package com.foodrescue.review;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** One person's 1-5 rating of another after a delivered mission. At most one per (mission, reviewer, subject). */
@Entity
@Table(name = "reviews")
public class Review {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "mission_id", nullable = false, updatable = false) private UUID missionId;
    @Column(name = "reviewer_id", nullable = false, updatable = false) private UUID reviewerId;
    @Column(name = "subject_id", nullable = false, updatable = false) private UUID subjectId;
    @Column(nullable = false, updatable = false) private short rating;
    @Column(length = 1000, updatable = false) private String comment;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt = Instant.now();

    protected Review() {}

    public Review(UUID missionId, UUID reviewerId, UUID subjectId, int rating, String comment) {
        if (rating < 1 || rating > 5) throw new IllegalArgumentException("rating must be 1-5");
        this.missionId = missionId;
        this.reviewerId = reviewerId;
        this.subjectId = subjectId;
        this.rating = (short) rating;
        this.comment = comment;
    }

    public UUID getId() { return id; }
    public UUID getMissionId() { return missionId; }
    public UUID getReviewerId() { return reviewerId; }
    public UUID getSubjectId() { return subjectId; }
    public int getRating() { return rating; }
    public String getComment() { return comment; }
    public Instant getCreatedAt() { return createdAt; }
}
