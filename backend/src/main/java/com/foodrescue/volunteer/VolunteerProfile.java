package com.foodrescue.volunteer;

import com.foodrescue.organization.VerificationStatus;
import com.foodrescue.user.User;
import jakarta.persistence.*;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.UUID;

@Entity
@Table(name = "volunteer_profiles")
public class VolunteerProfile {
    public enum VehicleType { NONE, BICYCLE, TWO_WHEELER, CAR, VAN }

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @MapsId
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "vehicle_type", nullable = false, length = 20)
    private VehicleType vehicleType = VehicleType.NONE;

    @Column(name = "available_days", nullable = false, length = 60)
    private String availableDays = "MON,TUE,WED,THU,FRI,SAT,SUN";

    @Column(name = "available_from")
    private LocalTime availableFrom;

    @Column(name = "available_to")
    private LocalTime availableTo;

    @Column(name = "service_radius_km", nullable = false)
    private int serviceRadiusKm = 5;

    @Column(length = 500)
    private String bio;

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false, length = 20)
    private VerificationStatus verificationStatus = VerificationStatus.PENDING;

    @Column(name = "accepting_missions", nullable = false)
    private boolean acceptingMissions = true;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected VolunteerProfile() {}

    public VolunteerProfile(User user) {
        this.user = user;
    }

    @PreUpdate
    void touch() { this.updatedAt = Instant.now(); }

    /** True when the volunteer said they are available at the given local day and time. */
    public boolean isAvailableAt(DayOfWeek day, LocalTime time) {
        String code = day.name().substring(0, 3);
        boolean dayOk = Arrays.stream(availableDays.split(",")).map(String::trim).anyMatch(code::equalsIgnoreCase);
        if (!dayOk) return false;
        if (availableFrom == null || availableTo == null) return true;
        return availableFrom.isBefore(availableTo)
                ? !time.isBefore(availableFrom) && !time.isAfter(availableTo)
                : !time.isBefore(availableFrom) || !time.isAfter(availableTo); // overnight window
    }

    public boolean isVerified() { return verificationStatus == VerificationStatus.VERIFIED; }

    public UUID getUserId() { return userId; }
    public User getUser() { return user; }
    public VehicleType getVehicleType() { return vehicleType; }
    public void setVehicleType(VehicleType vehicleType) { this.vehicleType = vehicleType; }
    public String getAvailableDays() { return availableDays; }
    public void setAvailableDays(String availableDays) { this.availableDays = availableDays; }
    public LocalTime getAvailableFrom() { return availableFrom; }
    public void setAvailableFrom(LocalTime availableFrom) { this.availableFrom = availableFrom; }
    public LocalTime getAvailableTo() { return availableTo; }
    public void setAvailableTo(LocalTime availableTo) { this.availableTo = availableTo; }
    public int getServiceRadiusKm() { return serviceRadiusKm; }
    public void setServiceRadiusKm(int serviceRadiusKm) { this.serviceRadiusKm = serviceRadiusKm; }
    public String getBio() { return bio; }
    public void setBio(String bio) { this.bio = bio; }
    public VerificationStatus getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(VerificationStatus verificationStatus) { this.verificationStatus = verificationStatus; }
    public boolean isAcceptingMissions() { return acceptingMissions; }
    public void setAcceptingMissions(boolean acceptingMissions) { this.acceptingMissions = acceptingMissions; }
}
