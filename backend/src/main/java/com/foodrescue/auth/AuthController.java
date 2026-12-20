package com.foodrescue.auth;

import com.foodrescue.auth.AuthDtos.*;
import com.foodrescue.common.ApiException;
import com.foodrescue.common.CurrentUser;
import com.foodrescue.config.AppProperties;
import com.foodrescue.demo.DemoService;
import jakarta.validation.constraints.NotNull;
import com.foodrescue.organization.OrganizationRepository;
import com.foodrescue.user.User;
import com.foodrescue.user.UserDto;
import com.foodrescue.user.UserRepository;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final JwtService jwtService;
    private final UserRepository users;
    private final OrganizationRepository organizations;
    private final AppProperties props;
    private final DemoService demo;

    public AuthController(AuthService authService, JwtService jwtService, UserRepository users,
                          OrganizationRepository organizations, AppProperties props, DemoService demo) {
        this.demo = demo;
        this.authService = authService;
        this.jwtService = jwtService;
        this.users = users;
        this.organizations = organizations;
        this.props = props;
    }

    @PostMapping("/register")
    public ResponseEntity<RegisterResponse> register(@Valid @RequestBody RegisterRequest req, HttpServletResponse res) {
        RegisterResponse body = authService.register(req);
        setSessionCookie(res, jwtService.issue(body.user().id()), jwtService.ttl());
        return ResponseEntity.status(HttpStatus.CREATED).body(body);
    }

    @PostMapping("/login")
    public UserDto login(@Valid @RequestBody LoginRequest req, HttpServletResponse res) {
        User user = authService.authenticate(req);
        authService.recordLogin(user);
        setSessionCookie(res, jwtService.issue(user.getId()), jwtService.ttl());
        return UserDto.of(user, organizations.findByOwnerId(user.getId()).orElse(null));
    }

    /**
     * Public demo only (DEMO_MODE=true): enter a shared sample account with one click, no password.
     * Answers 404 when the demo is off, so the endpoint does not exist on a real deployment.
     */
    @PostMapping("/demo-login")
    public UserDto demoLogin(@Valid @RequestBody DemoLoginRequest req, HttpServletResponse res) {
        User user = users.findById(demo.accountFor(req.role())).orElseThrow(() -> ApiException.notFound("Demo account"));
        setSessionCookie(res, jwtService.issue(user.getId()), jwtService.ttl());
        return UserDto.of(user, organizations.findByOwnerId(user.getId()).orElse(null));
    }

    public record DemoLoginRequest(@NotNull DemoService.DemoRole role) {}

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletResponse res) {
        setSessionCookie(res, "", Duration.ZERO);
        return ResponseEntity.noContent().build();
    }

    /** Returns 200 with {"user": null} when signed out, so the app can probe without console errors. */
    @GetMapping("/me")
    public Map<String, Object> me() {
        var principal = CurrentUser.find();
        if (principal.isEmpty()) return java.util.Collections.singletonMap("user", null);
        User user = users.findById(principal.get().id()).orElse(null);
        if (user == null) return java.util.Collections.singletonMap("user", null);
        return Map.of("user", UserDto.of(user, organizations.findByOwnerId(user.getId()).orElse(null)));
    }

    @PostMapping("/verify-email")
    public Map<String, String> verifyEmail(@Valid @RequestBody VerifyEmailRequest req) {
        authService.verifyEmail(req.token());
        return Map.of("message", "Your email address is confirmed.");
    }

    @PostMapping("/resend-verification")
    public Map<String, String> resendVerification() {
        var me = CurrentUser.require();
        User user = users.findById(me.id()).orElseThrow();
        if (user.isEmailVerified()) return Map.of("message", "Your email is already confirmed.");
        String link = authService.issueEmailVerification(user);
        return props.mail().devLinks()
                ? Map.of("message", "Verification email sent.", "devVerificationUrl", link)
                : Map.of("message", "Verification email sent.");
    }

    @PostMapping("/forgot-password")
    public Map<String, String> forgotPassword(@Valid @RequestBody ForgotPasswordRequest req) {
        authService.forgotPassword(req.email());
        return Map.of("message", "If an account exists for that email, a reset link has been sent.");
    }

    @PostMapping("/reset-password")
    public Map<String, String> resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        authService.resetPassword(req);
        return Map.of("message", "Your password has been changed. You can now sign in.");
    }

    @PostMapping("/change-password")
    public Map<String, String> changePassword(@Valid @RequestBody ChangePasswordRequest req) {
        authService.changePassword(CurrentUser.require().id(), req);
        return Map.of("message", "Password updated.");
    }

    private void setSessionCookie(HttpServletResponse res, String value, Duration maxAge) {
        ResponseCookie cookie = ResponseCookie.from(props.cookie().name(), value)
                .httpOnly(true)
                .secure(props.cookie().secure())
                .sameSite("Strict")
                .path("/")
                .maxAge(maxAge)
                .build();
        res.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
