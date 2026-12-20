package com.foodrescue.reservation;

import com.foodrescue.donation.Donation;
import com.foodrescue.user.User;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "reservations")
public class Reservation {
    /**
     * HELD: stock is taken and must be confirmed with a pickup plan before {@code expiresAt}.
     * CONFIRMED: a mission (volunteer or self-pickup) exists; held until the donation deadline.
     * COMPLETED: food delivered/collected. CANCELLED/RELEASED/EXPIRED: stock returned to the listing.
     */
    public enum Status { HELD, CONFIRMED, COMPLETED, CANCELLED, EXPIRED, RELEASED;
        public boolean isActive() { return this == HELD || this == CONFIRMED; }
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "donation_id", nullable = false)
    private Donation donation;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "requester_id", nullable = false)
    private User requester;

    @Column(name = "organization_id")
    private UUID organizationId;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal quantity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.HELD;

    @Column(name = "idempotency_key", nullable = false, length = 80)
    private String idempotencyKey;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(length = 500)
    private String note;

    @Version
    private long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected Reservation() {}

    public Reservation(Donation donation, User requester, UUID organizationId, BigDecimal quantity,
                       String idempotencyKey, Instant expiresAt, String note) {
        this.donation = donation;
        this.requester = requester;
        this.organizationId = organizationId;
        this.quantity = quantity;
        this.idempotencyKey = idempotencyKey;
        this.expiresAt = expiresAt;
        this.note = note;
    }

    @PreUpdate
    void touch() { this.updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public Donation getDonation() { return donation; }
    public User getRequester() { return requester; }
    public UUID getOrganizationId() { return organizationId; }
    public BigDecimal getQuantity() { return quantity; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
    public String getNote() { return note; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
