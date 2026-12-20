package com.foodrescue.auth;

import com.foodrescue.user.Role;
import jakarta.validation.constraints.*;

public final class AuthDtos {
    private AuthDtos() {}

    static final String PASSWORD_RULE = "^(?=.*[A-Za-z])(?=.*\\d).{10,72}$";

    public record RegisterRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Pattern(regexp = PASSWORD_RULE,
                    message = "Use 10 to 72 characters with at least one letter and one number") String password,
            @NotBlank @Size(min = 2, max = 120) String fullName,
            @NotNull Role role,
            @Pattern(regexp = "^\\+?[0-9 ]{7,20}$", message = "Enter a valid phone number") String phone,
            @Size(max = 80) String city,
            @DecimalMin("-90") @DecimalMax("90") Double latitude,
            @DecimalMin("-180") @DecimalMax("180") Double longitude,
            @Size(min = 2, max = 160) String organizationName,
            @Size(max = 60) String registrationNumber,
            @Pattern(regexp = "^[0-9]{14}$", message = "An FSSAI licence or registration number has 14 digits") String fssaiLicense,
            @Size(max = 300) String address,
            @AssertTrue(message = "You must accept the terms to register") boolean acceptTerms) {}

    public record LoginRequest(@NotBlank @Email String email, @NotBlank @Size(max = 72) String password) {}

    public record ForgotPasswordRequest(@NotBlank @Email String email) {}

    public record ResetPasswordRequest(
            @NotBlank @Size(max = 200) String token,
            @NotBlank @Pattern(regexp = PASSWORD_RULE,
                    message = "Use 10 to 72 characters with at least one letter and one number") String newPassword) {}

    public record VerifyEmailRequest(@NotBlank @Size(max = 200) String token) {}

    public record ChangePasswordRequest(
            @NotBlank @Size(max = 72) String currentPassword,
            @NotBlank @Pattern(regexp = PASSWORD_RULE,
                    message = "Use 10 to 72 characters with at least one letter and one number") String newPassword) {}

    public record RegisterResponse(com.foodrescue.user.UserDto user, String devVerificationUrl) {}
}
