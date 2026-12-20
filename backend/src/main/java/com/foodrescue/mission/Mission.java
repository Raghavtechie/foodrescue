package com.foodrescue.mission;

import com.foodrescue.reservation.Reservation;
import com.foodrescue.user.User;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "missions")
public class Mission {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reservation_id", nullable = false, unique = true)
    private Reservation reservation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "volunteer_id")
    private User volunteer;

    /** The NGO or recipient who owns the reservation and coordinates the mission. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "coordinator_id", nullable = false)
    private User coordinator;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MissionStatus status = MissionStatus.PENDING;

    @Column(name = "self_pickup", nullable = false)
    private boolean selfPickup;

    @Column(name = "drop_address", length = 300) private String dropAddress;
    @Column(name = "drop_latitude") private Double dropLatitude;
    @Column(name = "drop_longitude") private Double dropLongitude;
    @Column(length = 500) private String notes;
    @Column(name = "failure_reason", length = 300) private String failureReason;
    @Column(name = "assigned_at") private Instant assignedAt;
    @Column(name = "pickup_started_at") private Instant pickupStartedAt;
    @Column(name = "collected_at") private Instant collectedAt;
    @Column(name = "delivered_at") private Instant deliveredAt;
    @Column(name = "delivery_confirmed_at") private Instant deliveryConfirmedAt;
    @Version private long version;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt = Instant.now();
    @Column(name = "updated_at", nullable = false) private Instant updatedAt = Instant.now();

    protected Mission() {}

    public Mission(Reservation reservation, User coordinator, boolean selfPickup) {
        this.reservation = reservation;
        this.coordinator = coordinator;
        this.selfPickup = selfPickup;
    }

    @PreUpdate
    void touch() { this.updatedAt = Instant.now(); }

    /** Applies a validated transition and stamps the matching timestamp. */
    public void transition(MissionStatus next, Instant now) {
        if (!status.canMoveTo(next)) {
            throw new IllegalStateException("Cannot move a mission from " + status + " to " + next);
        }
        switch (next) {
            case ASSIGNED -> assignedAt = now;
            case PICKUP_STARTED -> pickupStartedAt = now;
            case COLLECTED -> collectedAt = now;
            case DELIVERED -> deliveredAt = now;
            case PENDING -> { assignedAt = null; volunteer = null; }
            default -> { }
        }
        status = next;
    }

    public UUID getId() { return id; }
    public Reservation getReservation() { return reservation; }
    public User getVolunteer() { return volunteer; }
    public void setVolunteer(User volunteer) { this.volunteer = volunteer; }
    public User getCoordinator() { return coordinator; }
    public MissionStatus getStatus() { return status; }
    public boolean isSelfPickup() { return selfPickup; }
    public String getDropAddress() { return dropAddress; }
    public void setDropAddress(String dropAddress) { this.dropAddress = dropAddress; }
    public Double getDropLatitude() { return dropLatitude; }
    public void setDropLatitude(Double dropLatitude) { this.dropLatitude = dropLatitude; }
    public Double getDropLongitude() { return dropLongitude; }
    public void setDropLongitude(Double dropLongitude) { this.dropLongitude = dropLongitude; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public String getFailureReason() { return failureReason; }
    public void setFailureReason(String failureReason) { this.failureReason = failureReason; }
    public Instant getAssignedAt() { return assignedAt; }
    public Instant getPickupStartedAt() { return pickupStartedAt; }
    public Instant getCollectedAt() { return collectedAt; }
    public Instant getDeliveredAt() { return deliveredAt; }
    public Instant getDeliveryConfirmedAt() { return deliveryConfirmedAt; }
    public void setDeliveryConfirmedAt(Instant deliveryConfirmedAt) { this.deliveryConfirmedAt = deliveryConfirmedAt; }
    public Instant getCreatedAt() { return createdAt; }
}
