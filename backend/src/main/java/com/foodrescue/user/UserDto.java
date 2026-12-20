package com.foodrescue.user;

import com.foodrescue.organization.Organization;
import java.time.Instant;
import java.util.UUID;

public record UserDto(
        UUID id,
        String email,
        String fullName,
        String phone,
        Role role,
        UserStatus status,
        boolean emailVerified,
        String city,
        Double latitude,
        Double longitude,
        String preferredLanguage,
        Instant createdAt,
        OrgSummary organization) {

    public record OrgSummary(UUID id, String name, String type, String verificationStatus) {}

    public static UserDto of(User u, Organization org) {
        return new UserDto(u.getId(), u.getEmail(), u.getFullName(), u.getPhone(), u.getRole(), u.getStatus(),
                u.isEmailVerified(), u.getCity(), u.getLatitude(), u.getLongitude(), u.getPreferredLanguage(),
                u.getCreatedAt(), org == null ? null : new OrgSummary(org.getId(), org.getName(),
                        org.getType().name(), org.getVerificationStatus().name()));
    }
}
