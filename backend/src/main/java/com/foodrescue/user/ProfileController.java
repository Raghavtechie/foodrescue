package com.foodrescue.user;

import com.foodrescue.audit.AuditService;
import com.foodrescue.common.ApiException;
import com.foodrescue.common.CurrentUser;
import com.foodrescue.organization.OrganizationRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {
    private final UserRepository users;
    private final OrganizationRepository organizations;
    private final AuditService audit;

    public ProfileController(UserRepository users, OrganizationRepository organizations, AuditService audit) {
        this.users = users;
        this.organizations = organizations;
        this.audit = audit;
    }

    public record ProfileUpdate(
            @NotBlank @Size(min = 2, max = 120) String fullName,
            @Pattern(regexp = "^$|^\\+?[0-9 ]{7,20}$", message = "Enter a valid phone number") String phone,
            @Size(max = 80) String city,
            @DecimalMin("-90") @DecimalMax("90") Double latitude,
            @DecimalMin("-180") @DecimalMax("180") Double longitude,
            @Pattern(regexp = "^(en|hi)$", message = "Supported languages: en, hi") String preferredLanguage) {}

    @GetMapping
    @Transactional(readOnly = true)
    public UserDto get() {
        User u = users.findById(CurrentUser.require().id()).orElseThrow(() -> ApiException.notFound("User"));
        return UserDto.of(u, organizations.findByOwnerId(u.getId()).orElse(null));
    }

    @PutMapping
    @Transactional
    public UserDto update(@Valid @RequestBody ProfileUpdate req) {
        User u = users.findById(CurrentUser.require().id()).orElseThrow(() -> ApiException.notFound("User"));
        u.setFullName(req.fullName().trim());
        u.setPhone(req.phone() == null || req.phone().isBlank() ? null : req.phone().trim());
        u.setCity(req.city() == null || req.city().isBlank() ? null : req.city().trim());
        u.setLatitude(req.latitude());
        u.setLongitude(req.longitude());
        if (req.preferredLanguage() != null) u.setPreferredLanguage(req.preferredLanguage());
        audit.record(u.getId(), "PROFILE_UPDATED", "USER", u.getId(), null);
        return UserDto.of(u, organizations.findByOwnerId(u.getId()).orElse(null));
    }
}
