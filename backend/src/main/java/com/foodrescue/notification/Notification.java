package com.foodrescue.notification;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notifications")
public class Notification {
    public enum Type {
        NEW_DONATION, DONATION_APPROVED, DONATION_REJECTED, DONATION_RESERVED, RESERVATION_UPDATE,
        RESERVATION_EXPIRED, MISSION_AVAILABLE, VOLUNTEER_ASSIGNED, PICKUP_UPDATE, DELIVERY_CONFIRMED,
        CANCELLATION, VERIFICATION_UPDATE, COMPLAINT_UPDATE, ACCOUNT, LISTING_CLOSED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private Type type;

    @Column(nullable = false, length = 160)
    private String title;

    @Column(length = 500)
    private String body;

    @Column(length = 200)
    private String link;

    @Column(name = "read_at")
    private Instant readAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected Notification() {}

    public Notification(UUID userId, Type type, String title, String body, String link) {
        this.userId = userId;
        this.type = type;
        this.title = title.length() > 160 ? title.substring(0, 160) : title;
        this.body = body != null && body.length() > 500 ? body.substring(0, 500) : body;
        this.link = link;
    }

    public Long getId() { return id; }
    public UUID getUserId() { return userId; }
    public Type getType() { return type; }
    public String getTitle() { return title; }
    public String getBody() { return body; }
    public String getLink() { return link; }
    public Instant getReadAt() { return readAt; }
    public void markRead(Instant when) { if (readAt == null) readAt = when; }
    public Instant getCreatedAt() { return createdAt; }
}
