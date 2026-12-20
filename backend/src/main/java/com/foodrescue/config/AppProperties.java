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
        Reservation reservation) {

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
}
