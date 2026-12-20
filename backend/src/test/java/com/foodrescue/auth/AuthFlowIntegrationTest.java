package com.foodrescue.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;

/**
 * Sign-up, sign-in, session cookie, email confirmation and access control over real HTTP against the
 * foodrescue_test database. Dev mail links are on so the test can read the confirmation token.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"app.mail.dev-links=true", "app.rate-limit.auth-requests-per-minute=1000"})
@ActiveProfiles("test")
class AuthFlowIntegrationTest {

    private static final String PASSWORD = "GoodPass12345";

    @Autowired
    TestRestTemplate http;

    private static String email() {
        return "auth-" + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
    }

    private static Map<String, Object> registration(String email, String password) {
        return Map.of("email", email, "password", password, "fullName", "Test Donor", "role", "INDIVIDUAL_DONOR",
                "city", "Bengaluru", "acceptTerms", true);
    }

    private static HttpHeaders json(String cookie) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        if (cookie != null) h.add(HttpHeaders.COOKIE, cookie);
        return h;
    }

    @SuppressWarnings("rawtypes")
    private ResponseEntity<Map> post(String path, Object body, String cookie) {
        return http.exchange(path, HttpMethod.POST, new HttpEntity<>(body, json(cookie)), Map.class);
    }

    @SuppressWarnings("rawtypes")
    private ResponseEntity<Map> get(String path, String cookie) {
        return http.exchange(path, HttpMethod.GET, new HttpEntity<>(json(cookie)), Map.class);
    }

    /** "fr_session=abc" from the Set-Cookie header, ready to send back. */
    private static String sessionCookie(ResponseEntity<?> res) {
        List<String> set = res.getHeaders().get(HttpHeaders.SET_COOKIE);
        assertThat(set).as("Set-Cookie").isNotNull();
        String c = set.stream().filter(s -> s.startsWith("fr_session=")).findFirst().orElseThrow();
        return c.substring(0, c.indexOf(';'));
    }

    @Test
    void demoEndpointsAreOffByDefault() {
        assertThat(post("/api/auth/demo-login", Map.of("role", "ADMIN"), null).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(get("/api/public/config", null).getBody().get("demoMode")).isEqualTo(false);
    }

    @Test
    void registerLoginAndSessionCookie() {
        String email = email();
        var reg = post("/api/auth/register", registration(email, PASSWORD), null);
        assertThat(reg.getStatusCode().is2xxSuccessful()).isTrue();
        assertThat((String) reg.getBody().get("devVerificationUrl")).contains("/verify-email?token=");

        var again = post("/api/auth/register", registration(email, PASSWORD), null);
        assertThat(again.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        var wrong = post("/api/auth/login", Map.of("email", email, "password", "WrongPass12345"), null);
        assertThat(wrong.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);

        var login = post("/api/auth/login", Map.of("email", email, "password", PASSWORD), null);
        assertThat(login.getStatusCode()).isEqualTo(HttpStatus.OK);
        String setCookie = login.getHeaders().get(HttpHeaders.SET_COOKIE).stream()
                .filter(s -> s.startsWith("fr_session=")).findFirst().orElseThrow();
        assertThat(setCookie).contains("HttpOnly").contains("SameSite=Strict");

        String cookie = sessionCookie(login);
        @SuppressWarnings("unchecked")
        Map<String, Object> user = (Map<String, Object>) get("/api/auth/me", cookie).getBody().get("user");
        assertThat(user.get("email")).isEqualTo(email);
        assertThat(user.get("role")).isEqualTo("INDIVIDUAL_DONOR");
        // Passwords and hashes never leave the server.
        assertThat(user).doesNotContainKeys("password", "passwordHash");

        assertThat(get("/api/auth/me", null).getBody()).doesNotContainKey("user");
    }

    @Test
    void weakPasswordIsRejectedWithAFieldError() {
        var res = post("/api/auth/register", registration(email(), "short"), null);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(((Map<?, ?>) res.getBody().get("fieldErrors")).containsKey("password")).isTrue();
    }

    @Test
    void emailConfirmationTokenWorksOnce() {
        var reg = post("/api/auth/register", registration(email(), PASSWORD), null);
        String url = (String) reg.getBody().get("devVerificationUrl");
        String token = java.net.URLDecoder.decode(url.substring(url.indexOf("token=") + 6), java.nio.charset.StandardCharsets.UTF_8);

        assertThat(post("/api/auth/verify-email", Map.of("token", token), null).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(post("/api/auth/verify-email", Map.of("token", token), null).getStatusCode().is4xxClientError()).isTrue();
        assertThat(post("/api/auth/verify-email", Map.of("token", "not-a-real-token"), null).getStatusCode().is4xxClientError()).isTrue();
    }

    @Test
    void forgotPasswordDoesNotRevealWhetherAnAccountExists() {
        var known = post("/api/auth/register", registration(email(), PASSWORD), null);
        String knownEmail = (String) ((Map<?, ?>) known.getBody().get("user")).get("email");
        var a = post("/api/auth/forgot-password", Map.of("email", knownEmail), null);
        var b = post("/api/auth/forgot-password", Map.of("email", email()), null);
        assertThat(a.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(b.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(a.getBody()).isEqualTo(b.getBody());
    }

    @Test
    void protectedEndpointsNeedTheRightRole() {
        assertThat(get("/api/admin/queues", null).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(get("/api/dashboard/me", null).getStatusCode().is4xxClientError()).isTrue();

        String email = email();
        post("/api/auth/register", registration(email, PASSWORD), null);
        String cookie = sessionCookie(post("/api/auth/login", Map.of("email", email, "password", PASSWORD), null));
        assertThat(get("/api/admin/queues", cookie).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(get("/api/admin/users", cookie).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void logoutClearsTheCookie() {
        String email = email();
        post("/api/auth/register", registration(email, PASSWORD), null);
        String cookie = sessionCookie(post("/api/auth/login", Map.of("email", email, "password", PASSWORD), null));
        var out = post("/api/auth/logout", Map.of(), cookie);
        assertThat(out.getStatusCode().is2xxSuccessful()).isTrue();
        String cleared = out.getHeaders().get(HttpHeaders.SET_COOKIE).stream()
                .filter(s -> s.startsWith("fr_session=")).findFirst().orElseThrow();
        assertThat(cleared).contains("Max-Age=0");
    }
}
