package com.foodrescue.donation;

import com.foodrescue.matching.MatchingService.MatchResult;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public final class DonationDtos {
    private DonationDtos() {}

    public static final Set<String> ALLERGENS = Set.of(
            "NONE", "GLUTEN", "MILK", "EGGS", "PEANUTS", "TREE_NUTS", "SOY", "FISH", "SHELLFISH", "SESAME", "MUSTARD");

    public record DonationRequest(
            @NotBlank @Size(min = 3, max = 120) String title,
            @Size(max = 1000) String description,
            @NotNull Donation.Category category,
            @NotNull Donation.FoodType foodType,
            @NotNull Donation.Diet diet,
            @NotNull @DecimalMin(value = "0.1") @DecimalMax("100000") @Digits(integer = 8, fraction = 2) BigDecimal quantity,
            @NotNull Donation.Unit unit,
            @DecimalMin("0.1") @DecimalMax("100000") @Digits(integer = 8, fraction = 2) BigDecimal estimatedWeightKg,
            @NotNull Instant preparedAt,
            Instant bestBefore,
            @NotNull Instant collectBy,
            @NotNull Donation.Storage storage,
            @Size(max = 11) List<@Pattern(regexp = "^[A-Z_]{2,20}$") String> allergens,
            boolean hygieneAttested,
            @NotBlank @Size(min = 5, max = 300) String pickupAddress,
            @NotBlank @Size(max = 80) String city,
            @NotNull @DecimalMin("-90") @DecimalMax("90") Double latitude,
            @NotNull @DecimalMin("-180") @DecimalMax("180") Double longitude,
            @Size(max = 500) String pickupInstructions,
            boolean confirmNotDuplicate) {}

    public record SafetyCheckDto(String code, String outcome, String message, Instant createdAt, boolean humanReview) {
        static SafetyCheckDto of(SafetyRecord r) {
            return new SafetyCheckDto(r.getCheckCode(), r.getOutcome().name(), r.getMessage(), r.getCreatedAt(), r.getReviewerId() != null);
        }
    }

    public record DonationDto(
            UUID id,
            String title,
            String description,
            String category,
            String foodType,
            String diet,
            BigDecimal quantity,
            BigDecimal availableQuantity,
            String unit,
            BigDecimal estimatedWeightKg,
            Instant preparedAt,
            Instant bestBefore,
            Instant collectBy,
            String storage,
            List<String> allergens,
            boolean hygieneAttested,
            String city,
            double latitude,
            double longitude,
            boolean locationApproximate,
            String pickupAddress,
            String pickupInstructions,
            String directionsUrl,
            boolean household,
            String status,
            String urgency,
            String donorName,
            boolean donorVerified,
            UUID donorId,
            List<String> imageUrls,
            Instant createdAt,
            Double distanceKm,
            String reviewNotes,
            UUID possibleDuplicateOf,
            List<SafetyCheckDto> safetyChecks,
            MatchResult match,
            boolean canEdit,
            boolean canReserve) {}

    public record CreateResult(DonationDto donation, List<String> warnings) {}

    public record ReviewRequest(@NotNull Boolean approve, @Size(max = 1000) String notes) {}

    public record CancelRequest(@Size(max = 300) String reason) {}
}
