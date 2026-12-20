package com.foodrescue.demo;

import static org.assertj.core.api.Assertions.assertThat;

import com.foodrescue.donation.DonationRepository;
import com.foodrescue.user.UserRepository;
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

/** The public portfolio demo (DEMO_MODE=true) over real HTTP against foodrescue_test. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "app.demo.enabled=true")
@ActiveProfiles("test")
class DemoModeIntegrationTest {

    @Autowired TestRestTemplate http;
    @Autowired DemoService demo;
    @Autowired UserRepository users;
    @Autowired DonationRepository donations;

    private static HttpHeaders json(String cookie) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        if (cookie != null) h.add(HttpHeaders.COOKIE, cookie);
        return h;
    }

    @SuppressWarnings("rawtypes")
    private ResponseEntity<Map> call(HttpMethod method, String path, Object body, String cookie) {
        return http.exchange(path, method, new HttpEntity<>(body, json(cookie)), Map.class);
    }

    private String demoLogin(String role) {
        var res = call(HttpMethod.POST, "/api/auth/demo-login", Map.of("role", role), null);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody().get("role")).isEqualTo(role);
        String c = res.getHeaders().get(HttpHeaders.SET_COOKIE).stream()
                .filter(s -> s.startsWith("fr_session=")).findFirst().orElseThrow();
        return c.substring(0, c.indexOf(';'));
    }

    @Test
    @SuppressWarnings("unchecked")
    void configListsEverySampleAccount() {
        var res = call(HttpMethod.GET, "/api/public/config", null, null);
        assertThat(res.getBody().get("demoMode")).isEqualTo(true);
        assertThat((List<Map<String, Object>>) res.getBody().get("demoAccounts"))
                .extracting(a -> a.get("role"))
                .containsExactlyInAnyOrder("BUSINESS_DONOR", "INDIVIDUAL_DONOR", "NGO", "VOLUNTEER", "RECIPIENT", "ADMIN");
    }

    @Test
    @SuppressWarnings("unchecked")
    void sampleListingsArePublicIncludingTheReviewedHouseholdOne() {
        var res = call(HttpMethod.GET, "/api/public/donations?size=50", null, null);
        List<String> titles = ((List<Map<String, Object>>) res.getBody().get("items")).stream()
                .map(i -> (String) i.get("title")).toList();
        assertThat(titles).contains("Veg biryani and raita", "Chapati and dal", "Bananas and apples",
                "Packaged bread loaves", "Home-cooked rajma chawal");
    }

    @Test
    void demoAccountsCannotChangeTheirProfileOrPassword() {
        String ngo = demoLogin("NGO");
        assertThat(call(HttpMethod.GET, "/api/organizations/mine", null, ngo).getStatusCode()).isEqualTo(HttpStatus.OK);

        var profile = call(HttpMethod.PUT, "/api/profile", Map.of("fullName", "Changed"), ngo);
        assertThat(profile.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(profile.getBody().get("code")).isEqualTo("DEMO_READ_ONLY");

        var pw = call(HttpMethod.POST, "/api/auth/change-password",
                Map.of("currentPassword", "x", "newPassword", "NewPass12345"), ngo);
        assertThat(pw.getBody().get("code")).isEqualTo("DEMO_READ_ONLY");
    }

    @Test
    void demoAdminCanReadButNotChangeAnything() {
        String admin = demoLogin("ADMIN");
        assertThat(call(HttpMethod.GET, "/api/admin/queues", null, admin).getStatusCode()).isEqualTo(HttpStatus.OK);

        UUID volunteer = demo.accountFor(DemoService.DemoRole.VOLUNTEER);
        var suspend = call(HttpMethod.POST, "/api/admin/users/" + volunteer + "/suspend", Map.of("reason", "testing the demo"), admin);
        assertThat(suspend.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(suspend.getBody().get("code")).isEqualTo("DEMO_READ_ONLY");
        assertThat(users.findById(volunteer).orElseThrow().isActive()).isTrue();

        assertThat(call(HttpMethod.POST, "/api/notifications/read-all", null, admin).getStatusCode().is2xxSuccessful()).isTrue();
    }

    @Test
    void restartingDoesNotDuplicateAccountsOrLiveListings() {
        long usersBefore = users.count();
        long listingsBefore = donations.count();
        demo.run(null);
        assertThat(users.count()).isEqualTo(usersBefore);
        assertThat(donations.count()).isEqualTo(listingsBefore);
    }
}
