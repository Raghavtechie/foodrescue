package com.foodrescue.common;

import com.foodrescue.auth.AuthUser;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class CurrentUser {
    private CurrentUser() {}

    public static Optional<AuthUser> find() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthUser user) return Optional.of(user);
        return Optional.empty();
    }

    public static AuthUser require() {
        return find().orElseThrow(() ->
                new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED", "Please sign in to continue."));
    }

    /** Sensitive actions (posting food, reserving, missions) need a confirmed email address. */
    public static AuthUser requireVerified() {
        AuthUser user = require();
        if (!user.emailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED",
                    "Please verify your email address before doing this.");
        }
        return user;
    }
}
