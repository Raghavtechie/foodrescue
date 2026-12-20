package com.foodrescue.donation;

import com.foodrescue.organization.Organization;
import com.foodrescue.user.User;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "donations")
public class Donation {
    public enum Category { PREPARED_MEALS, FRUITS, VEGETABLES, BAKERY, PACKAGED_GROCERIES, DAIRY, OTHER }
    /** Prepared (cooked) food and packaged food follow different safety rules. */
    public enum FoodType { PREPARED, PACKAGED, RAW_PRODUCE }
    public enum Diet { VEG, NON_VEG, VEGAN }
    public enum Unit { KG, SERVINGS, PACKETS, LITRES, ITEMS }
    public enum Storage { ROOM_TEMPERATURE, REFRIGERATED, FROZEN }
    public enum Status { PENDING_REVIEW, AVAILABLE, FULLY_RESERVED, COMPLETED, CANCELLED, EXPIRED, REJECTED }
    public enum Urgency { CRITICAL, HIGH, NORMAL }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "donor_id", nullable = false)
    private User donor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "organization_id")
    private Organization organization;

    @Column(nullable = false, length = 120) private String title;
    @Column(length = 1000) private String description;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 30) private Category category;
    @Enumerated(EnumType.STRING) @Column(name = "food_type", nullable = false, length = 20) private FoodType foodType;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) private Diet diet;
    @Column(nullable = false, precision = 10, scale = 2) private BigDecimal quantity;
    @Column(name = "available_quantity", nullable = false, precision = 10, scale = 2) private BigDecimal availableQuantity;
    @Enumerated(EnumType.STRING) @Column(name = "quantity_unit", nullable = false, length = 10) private Unit unit;
    @Column(name = "estimated_weight_kg", precision = 10, scale = 2) private BigDecimal estimatedWeightKg;
    @Column(name = "prepared_at", nullable = false) private Instant preparedAt;
    @Column(name = "best_before") private Instant bestBefore;
    @Column(name = "collect_by", nullable = false) private Instant collectBy;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private Storage storage;
    @Column(length = 200) private String allergens;
    @Column(name = "hygiene_attested", nullable = false) private boolean hygieneAttested;
    @Column(name = "pickup_address", nullable = false, length = 300) private String pickupAddress;
    @Column(nullable = false, length = 80) private String city;
    @Column(nullable = false) private double latitude;
    @Column(nullable = false) private double longitude;
    @Column(name = "pickup_instructions", length = 500) private String pickupInstructions;
    @Column(nullable = false) private boolean household;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private Status status;
    @Column(name = "review_notes", length = 1000) private String reviewNotes;
    @Column(name = "possible_duplicate_of") private UUID possibleDuplicateOf;
    @Version private long version;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt = Instant.now();
    @Column(name = "updated_at", nullable = false) private Instant updatedAt = Instant.now();

    protected Donation() {}

    public Donation(User donor, Organization organization, boolean household) {
        this.donor = donor;
        this.organization = organization;
        this.household = household;
    }

    @PreUpdate
    void touch() { this.updatedAt = Instant.now(); }

    /** Urgency from the time left before the collection deadline. */
    public static Urgency urgencyAt(Instant collectBy, Instant now) {
        long minutes = Duration.between(now, collectBy).toMinutes();
        if (minutes <= 120) return Urgency.CRITICAL;
        if (minutes <= 360) return Urgency.HIGH;
        return Urgency.NORMAL;
    }

    public Urgency urgency(Instant now) { return urgencyAt(collectBy, now); }

    /** Listed and reservable right now. Expired listings are never available even before the expiry job runs. */
    public boolean isReservable(Instant now) {
        return status == Status.AVAILABLE && collectBy.isAfter(now) && availableQuantity.signum() > 0;
    }

    public boolean isEditable() {
        return (status == Status.PENDING_REVIEW || status == Status.AVAILABLE) && availableQuantity.compareTo(quantity) == 0;
    }

    public UUID getId() { return id; }
    public User getDonor() { return donor; }
    public Organization getOrganization() { return organization; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Category getCategory() { return category; }
    public void setCategory(Category category) { this.category = category; }
    public FoodType getFoodType() { return foodType; }
    public void setFoodType(FoodType foodType) { this.foodType = foodType; }
    public Diet getDiet() { return diet; }
    public void setDiet(Diet diet) { this.diet = diet; }
    public BigDecimal getQuantity() { return quantity; }
    public void setQuantity(BigDecimal quantity) { this.quantity = quantity; }
    public BigDecimal getAvailableQuantity() { return availableQuantity; }
    public void setAvailableQuantity(BigDecimal availableQuantity) { this.availableQuantity = availableQuantity; }
    public Unit getUnit() { return unit; }
    public void setUnit(Unit unit) { this.unit = unit; }
    public BigDecimal getEstimatedWeightKg() { return estimatedWeightKg; }
    public void setEstimatedWeightKg(BigDecimal estimatedWeightKg) { this.estimatedWeightKg = estimatedWeightKg; }
    public Instant getPreparedAt() { return preparedAt; }
    public void setPreparedAt(Instant preparedAt) { this.preparedAt = preparedAt; }
    public Instant getBestBefore() { return bestBefore; }
    public void setBestBefore(Instant bestBefore) { this.bestBefore = bestBefore; }
    public Instant getCollectBy() { return collectBy; }
    public void setCollectBy(Instant collectBy) { this.collectBy = collectBy; }
    public Storage getStorage() { return storage; }
    public void setStorage(Storage storage) { this.storage = storage; }
    public String getAllergens() { return allergens; }
    public void setAllergens(String allergens) { this.allergens = allergens; }
    public boolean isHygieneAttested() { return hygieneAttested; }
    public void setHygieneAttested(boolean hygieneAttested) { this.hygieneAttested = hygieneAttested; }
    public String getPickupAddress() { return pickupAddress; }
    public void setPickupAddress(String pickupAddress) { this.pickupAddress = pickupAddress; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public double getLatitude() { return latitude; }
    public void setLatitude(double latitude) { this.latitude = latitude; }
    public double getLongitude() { return longitude; }
    public void setLongitude(double longitude) { this.longitude = longitude; }
    public String getPickupInstructions() { return pickupInstructions; }
    public void setPickupInstructions(String pickupInstructions) { this.pickupInstructions = pickupInstructions; }
    public boolean isHousehold() { return household; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public String getReviewNotes() { return reviewNotes; }
    public void setReviewNotes(String reviewNotes) { this.reviewNotes = reviewNotes; }
    public UUID getPossibleDuplicateOf() { return possibleDuplicateOf; }
    public void setPossibleDuplicateOf(UUID possibleDuplicateOf) { this.possibleDuplicateOf = possibleDuplicateOf; }
    public long getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
