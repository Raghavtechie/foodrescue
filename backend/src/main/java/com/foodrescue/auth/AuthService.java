package com.foodrescue.auth;

import com.foodrescue.audit.AuditService;
import com.foodrescue.auth.AuthDtos.*;
import com.foodrescue.common.ApiException;
import com.foodrescue.config.AppProperties;
import com.foodrescue.organization.Organization;
import com.foodrescue.organization.OrganizationRepository;
import com.foodrescue.organization.OrganizationType;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import com.foodrescue.user.UserDto;
import com.foodrescue.user.UserRepository;
import com.foodrescue.volunteer.VolunteerProfile;
import com.foodrescue.volunteer.VolunteerProfileRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private static final Duration VERIFY_TTL = Duration.ofHours(48);
    private static final Duration RESET_TTL = Duration.ofMinutes(30);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository users;
    private final OrganizationRepository organizations;
    private final VolunteerProfileRepository volunteers;
    private final AuthTokenRepository tokens;
    private final PasswordEncoder encoder;
    private final MailService mail;
    private final AuditService audit;
    private final AppProperties props;
    /** Compared against when the email is unknown, so response time does not reveal whether an account exists. */
    private final String dummyHash;

    public AuthService(UserRepository users, OrganizationRepository organizations, VolunteerProfileRepository volunteers,
                       AuthTokenRepository tokens, PasswordEncoder encoder, MailService mail, AuditService audit,
                       AppProperties props) {
        this.users = users;
        this.organizations = organizations;
        this.volunteers = volunteers;
        this.tokens = tokens;
        this.encoder = encoder;
        this.mail = mail;
        this.audit = audit;
        this.props = props;
        this.dummyHash = encoder.encode("dummy-password-for-timing-1");
    }

    @Transactional
    public RegisterResponse register(RegisterRequest req) {
        if (req.role() == Role.ADMIN) {
            throw ApiException.badRequest("ROLE_NOT_ALLOWED", "This account type cannot be created by sign-up.");
        }
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("EMAIL_TAKEN", "An account with this email already exists.");
        }
        if (req.role().isOrganization() && (req.organizationName() == null || req.organizationName().isBlank())) {
            throw ApiException.badRequest("ORG_NAME_REQUIRED", "Organization name is required for this account type.");
        }
        if (req.role() == Role.BUSINESS_DONOR && (req.fssaiLicense() == null || req.fssaiLicense().isBlank())) {
            throw ApiException.badRequest("FSSAI_REQUIRED",
                    "Food businesses must provide their 14-digit FSSAI licence or registration number.");
        }

        User user = new User(email, encoder.encode(req.password()), req.fullName().trim(), req.role());
        user.setPhone(blankToNull(req.phone()));
        user.setCity(blankToNull(req.city()));
        user.setLatitude(req.latitude());
        user.setLongitude(req.longitude());
        users.save(user);

        Organization org = null;
        if (req.role().isOrganization()) {
            org = new Organization(user, req.role() == Role.NGO ? OrganizationType.NGO : OrganizationType.BUSINESS,
                    req.organizationName().trim());
            org.setRegistrationNumber(blankToNull(req.registrationNumber()));
            org.setFssaiLicense(blankToNull(req.fssaiLicense()));
            org.setAddress(blankToNull(req.address()));
            org.setCity(blankToNull(req.city()));
            org.setLatitude(req.latitude());
            org.setLongitude(req.longitude());
            org.setPhone(blankToNull(req.phone()));
            organizations.save(org);
        }
        if (req.role() == Role.VOLUNTEER) {
            volunteers.save(new VolunteerProfile(user));
        }

        String link = issueEmailVerification(user);
        audit.record(user.getId(), "USER_REGISTERED", "USER", user.getId(), "role=" + req.role());
        return new RegisterResponse(UserDto.of(user, org), props.mail().devLinks() ? link : null);
    }

    @Transactional(readOnly = true)
    public User authenticate(LoginRequest req) {
        User user = users.findByEmailIgnoreCase(req.email().trim()).orElse(null);
        if (user == null) {
            encoder.matches(req.password(), dummyHash);
            throw new BadCredentialsException("bad credentials");
        }
        if (!encoder.matches(req.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("bad credentials");
        }
        if (!user.isActive()) {
            throw ApiException.forbidden("This account has been suspended. Contact support for help.");
        }
        return user;
    }

    @Transactional
    public void recordLogin(User user) {
        audit.record(user.getId(), "USER_LOGIN", "USER", user.getId(), null);
    }

    @Transactional
    public String issueEmailVerification(User user) {
        String raw = newRawToken();
        tokens.invalidateAll(user.getId(), AuthToken.Purpose.EMAIL_VERIFY, Instant.now());
        tokens.save(new AuthToken(user.getId(), AuthToken.Purpose.EMAIL_VERIFY, sha256(raw), Instant.now().plus(VERIFY_TTL)));
        String link = props.frontendUrl() + "/verify-email?token=" + raw;
        mail.send(user.getEmail(), "Confirm your FoodRescue email",
                "Hello " + user.getFullName() + ",\n\nConfirm your email address by opening this link within 48 hours:\n" + link);
        return link;
    }

    @Transactional
    public void verifyEmail(String rawToken) {
        AuthToken token = tokens.findByTokenHashAndPurpose(sha256(rawToken), AuthToken.Purpose.EMAIL_VERIFY)
                .filter(t -> t.isUsable(Instant.now()))
                .orElseThrow(() -> ApiException.badRequest("INVALID_TOKEN", "This link is invalid or has expired."));
        token.markUsed(Instant.now());
        User user = users.findById(token.getUserId()).orElseThrow(() -> ApiException.notFound("User"));
        user.setEmailVerified(true);
        audit.record(user.getId(), "EMAIL_VERIFIED", "USER", user.getId(), null);
    }

    /** Always succeeds from the caller's point of view, so it cannot be used to discover accounts. */
    @Transactional
    public void forgotPassword(String email) {
        users.findByEmailIgnoreCase(email.trim()).filter(User::isActive).ifPresent(user -> {
            String raw = newRawToken();
            tokens.invalidateAll(user.getId(), AuthToken.Purpose.PASSWORD_RESET, Instant.now());
            tokens.save(new AuthToken(user.getId(), AuthToken.Purpose.PASSWORD_RESET, sha256(raw), Instant.now().plus(RESET_TTL)));
            mail.send(user.getEmail(), "Reset your FoodRescue password",
                    "Someone asked to reset the password for this account. If it was you, open this link within 30 minutes:\n"
                            + props.frontendUrl() + "/reset-password?token=" + raw
                            + "\n\nIf it was not you, ignore this email; your password has not changed.");
            audit.record(user.getId(), "PASSWORD_RESET_REQUESTED", "USER", user.getId(), null);
        });
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest req) {
        AuthToken token = tokens.findByTokenHashAndPurpose(sha256(req.token()), AuthToken.Purpose.PASSWORD_RESET)
                .filter(t -> t.isUsable(Instant.now()))
                .orElseThrow(() -> ApiException.badRequest("INVALID_TOKEN", "This link is invalid or has expired."));
        token.markUsed(Instant.now());
        User user = users.findById(token.getUserId()).orElseThrow(() -> ApiException.notFound("User"));
        user.setPasswordHash(encoder.encode(req.newPassword()));
        // Following the emailed link also proves control of the mailbox.
        user.setEmailVerified(true);
        audit.record(user.getId(), "PASSWORD_RESET", "USER", user.getId(), null);
    }

    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest req) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (!encoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("WRONG_PASSWORD", "Your current password is incorrect.");
        }
        user.setPasswordHash(encoder.encode(req.newPassword()));
        audit.record(userId, "PASSWORD_CHANGED", "USER", userId, null);
    }

    static String newRawToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String sha256(String raw) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
