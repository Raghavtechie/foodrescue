package com.foodrescue.organization;

import com.foodrescue.user.User;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "organizations")
public class Organization {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false, unique = true)
    private User owner;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private OrganizationType type;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(name = "registration_number", length = 60)
    private String registrationNumber;

    @Column(name = "fssai_license", length = 20)
    private String fssaiLicense;

    @Column(length = 300)
    private String address;

    @Column(length = 80)
    private String city;

    private Double latitude;
    private Double longitude;

    @Column(length = 1000)
    private String description;

    @Column(length = 20)
    private String phone;

    @Column(name = "daily_capacity_kg", precision = 10, scale = 2)
    private BigDecimal dailyCapacityKg;

    @Column(name = "service_radius_km", nullable = false)
    private int serviceRadiusKm = 10;

    @Column(name = "veg_only", nullable = false)
    private boolean vegOnly;

    /** Comma-separated FoodCategory names; null or blank means all categories. */
    @Column(name = "accepted_categories", length = 200)
    private String acceptedCategories;

    /** Comma-separated allergen names the organization cannot accept. */
    @Column(name = "excluded_allergens", length = 200)
    private String excludedAllergens;

    @Column(name = "beneficiaries_served")
    private Integer beneficiariesServed;

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false, length = 20)
    private VerificationStatus verificationStatus = VerificationStatus.PENDING;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected Organization() {}

    public Organization(User owner, OrganizationType type, String name) {
        this.owner = owner;
        this.type = type;
        this.name = name;
    }

    @PreUpdate
    void touch() { this.updatedAt = Instant.now(); }

    public boolean isVerified() { return verificationStatus == VerificationStatus.VERIFIED; }

    public UUID getId() { return id; }
    public User getOwner() { return owner; }
    public OrganizationType getType() { return type; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getRegistrationNumber() { return registrationNumber; }
    public void setRegistrationNumber(String registrationNumber) { this.registrationNumber = registrationNumber; }
    public String getFssaiLicense() { return fssaiLicense; }
    public void setFssaiLicense(String fssaiLicense) { this.fssaiLicense = fssaiLicense; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }
    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public BigDecimal getDailyCapacityKg() { return dailyCapacityKg; }
    public void setDailyCapacityKg(BigDecimal dailyCapacityKg) { this.dailyCapacityKg = dailyCapacityKg; }
    public int getServiceRadiusKm() { return serviceRadiusKm; }
    public void setServiceRadiusKm(int serviceRadiusKm) { this.serviceRadiusKm = serviceRadiusKm; }
    public boolean isVegOnly() { return vegOnly; }
    public void setVegOnly(boolean vegOnly) { this.vegOnly = vegOnly; }
    public String getAcceptedCategories() { return acceptedCategories; }
    public void setAcceptedCategories(String acceptedCategories) { this.acceptedCategories = acceptedCategories; }
    public String getExcludedAllergens() { return excludedAllergens; }
    public void setExcludedAllergens(String excludedAllergens) { this.excludedAllergens = excludedAllergens; }
    public Integer getBeneficiariesServed() { return beneficiariesServed; }
    public void setBeneficiariesServed(Integer beneficiariesServed) { this.beneficiariesServed = beneficiariesServed; }
    public VerificationStatus getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(VerificationStatus verificationStatus) { this.verificationStatus = verificationStatus; }
    public Instant getCreatedAt() { return createdAt; }
}
