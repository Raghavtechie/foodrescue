package com.foodrescue.reservation;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public final class ReservationDtos {
    private ReservationDtos() {}

    public record ReserveRequest(
            @NotNull UUID donationId,
            @NotNull @DecimalMin("0.01") @Digits(integer = 8, fraction = 2) BigDecimal quantity,
            @Size(max = 500) String note) {}

    public record ReservationDto(
            UUID id, UUID donationId, String donationTitle, String donationCity, String unit,
            BigDecimal quantity, String status, Instant expiresAt, Instant collectBy, String note,
            UUID requesterId, String requesterName, String requesterRole, UUID missionId, String missionStatus,
            Instant createdAt) {}

    public record EventDto(String fromStatus, String toStatus, String note, Instant createdAt) {
        static EventDto of(ReservationEvent e) {
            return new EventDto(e.getFromStatus(), e.getToStatus(), e.getNote(), e.getCreatedAt());
        }
    }
}
