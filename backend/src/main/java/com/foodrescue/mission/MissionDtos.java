package com.foodrescue.mission;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class MissionDtos {
    private MissionDtos() {}

    public record CreateMissionRequest(
            @NotNull UUID reservationId,
            boolean selfPickup,
            UUID volunteerId,
            @Size(max = 300) String dropAddress,
            @DecimalMin("-90") @DecimalMax("90") Double dropLatitude,
            @DecimalMin("-180") @DecimalMax("180") Double dropLongitude,
            @Size(max = 500) String notes) {}

    public record AssignRequest(@NotNull UUID volunteerId) {}

    public record StatusRequest(@NotNull MissionStatus status, @Size(max = 300) String note) {}

    public record EventDto(String fromStatus, String toStatus, String note, Instant createdAt) {}

    public record MissionDto(
            UUID id, String status, boolean selfPickup,
            UUID reservationId, UUID donationId, String donationTitle, String category,
            BigDecimal quantity, String unit, Instant collectBy, String urgency,
            String donorName, String donorPhone,
            String pickupCity, String pickupAddress, double pickupLatitude, double pickupLongitude,
            boolean pickupApproximate, String pickupInstructions, String pickupDirectionsUrl,
            String coordinatorName, String coordinatorPhone,
            UUID volunteerId, String volunteerName, String volunteerPhone,
            String dropAddress, Double dropLatitude, Double dropLongitude, String dropDirectionsUrl,
            String notes, String failureReason,
            Instant assignedAt, Instant pickupStartedAt, Instant collectedAt, Instant deliveredAt,
            Instant deliveryConfirmedAt, Instant createdAt,
            Double distanceKm, List<String> allowedActions, List<EventDto> events) {}

    public record VolunteerSuggestion(UUID volunteerId, String name, String vehicleType, double distanceKm,
                                      int score, boolean availableNow, long activeMissions,
                                      Double reliability, List<String> reasons) {}
}
