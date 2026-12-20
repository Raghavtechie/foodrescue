package com.foodrescue.analytics;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** Written once per delivered mission. All impact figures are computed from these rows only. */
@Entity
@Table(name = "impact_records")
public class ImpactRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "mission_id", nullable = false, unique = true) private UUID missionId;
    @Column(name = "donation_id", nullable = false) private UUID donationId;
    @Column(name = "donor_id", nullable = false) private UUID donorId;
    @Column(name = "recipient_id", nullable = false) private UUID recipientId;
    @Column(name = "organization_id") private UUID organizationId;
    @Column(nullable = false, length = 30) private String category;
    @Column(nullable = false, precision = 10, scale = 2) private BigDecimal quantity;
    @Column(name = "quantity_unit", nullable = false, length = 10) private String quantityUnit;
    @Column(name = "estimated_kg", nullable = false, precision = 10, scale = 2) private BigDecimal estimatedKg;
    @Column(name = "estimated_meals", nullable = false, precision = 10, scale = 1) private BigDecimal estimatedMeals;
    @Column(name = "delivered_at", nullable = false) private Instant deliveredAt;

    protected ImpactRecord() {}

    public ImpactRecord(UUID missionId, UUID donationId, UUID donorId, UUID recipientId, UUID organizationId,
                        String category, BigDecimal quantity, String quantityUnit, BigDecimal estimatedKg,
                        BigDecimal estimatedMeals, Instant deliveredAt) {
        this.missionId = missionId;
        this.donationId = donationId;
        this.donorId = donorId;
        this.recipientId = recipientId;
        this.organizationId = organizationId;
        this.category = category;
        this.quantity = quantity;
        this.quantityUnit = quantityUnit;
        this.estimatedKg = estimatedKg;
        this.estimatedMeals = estimatedMeals;
        this.deliveredAt = deliveredAt;
    }

    public Long getId() { return id; }
    public UUID getMissionId() { return missionId; }
    public UUID getDonationId() { return donationId; }
    public UUID getDonorId() { return donorId; }
    public UUID getRecipientId() { return recipientId; }
    public UUID getOrganizationId() { return organizationId; }
    public String getCategory() { return category; }
    public BigDecimal getQuantity() { return quantity; }
    public String getQuantityUnit() { return quantityUnit; }
    public BigDecimal getEstimatedKg() { return estimatedKg; }
    public BigDecimal getEstimatedMeals() { return estimatedMeals; }
    public Instant getDeliveredAt() { return deliveredAt; }
}
