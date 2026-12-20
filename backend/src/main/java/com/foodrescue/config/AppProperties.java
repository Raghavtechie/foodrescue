package com.foodrescue.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        Jwt jwt,
        Cookie cookie,
        String frontendUrl,
        BootstrapAdmin bootstrapAdmin,
        RateLimit rateLimit,
        Mail mail,
        Storage storage,
        Reservation reservation,
        Demo demo) {

    public record Jwt(String secret, long ttlMinutes) {}

    public record Cookie(String name, boolean secure) {}

    public record BootstrapAdmin(String email, String password) {}

    public record RateLimit(int authRequestsPerMinute) {}

    /**
     * No mail provider is configured locally: messages are written to the log. With devLinks on,
     * the email-verification link is also returned to the person who just registered, so the flow
     * can be tested without a mailbox. Never enable devLinks in production.
     */
    public record Mail(boolean devLinks) {}

    public record Storage(String uploadDir) {}

    /** How long a reservation is held before it must be confirmed with a pickup plan. */
    public record Reservation(int holdMinutes) {}

    /**
     * Public demo (for a portfolio link). When enabled, shared sample accounts are created and can be
     * entered with one click (no password), sample listings are kept fresh, and those accounts cannot
     * change their profile or password; the demo admin is read-only. Never enable on a real deployment.
     */
    public record Demo(boolean enabled) {}

    /** A missing "app.demo" section (e.g. in test config) means the demo is off. */
    public boolean demoEnabled() {
        return demo != null && demo.enabled();
    }
}
