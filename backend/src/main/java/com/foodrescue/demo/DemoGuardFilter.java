package com.foodrescue.demo;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.foodrescue.common.ApiError;
import com.foodrescue.common.CurrentUser;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Keeps the shared demo accounts usable for the next visitor. Runs after authentication.
 * <ul>
 *   <li>Every demo account: no changes to password, profile, organization, volunteer profile or documents.</li>
 *   <li>The demo admin: read-only (it could otherwise suspend accounts or reject verifications).</li>
 * </ul>
 * Everything else (posting food, reserving, missions, reviews, reports) works normally. Does nothing when the demo is off.
 */
@Component
public class DemoGuardFilter extends OncePerRequestFilter {
    private static final List<String> LOCKED_PREFIXES = List.of(
            "/api/auth/change-password", "/api/auth/resend-verification", "/api/profile",
            "/api/organizations/mine", "/api/volunteers/me", "/api/verification/documents");
    /** The demo admin may still read and clear its own notifications and sign out. */
    private static final List<String> ADMIN_ALLOWED_WRITES = List.of("/api/notifications", "/api/auth/logout");

    private final DemoService demo;
    private final ObjectMapper mapper;

    public DemoGuardFilter(DemoService demo, ObjectMapper mapper) {
        this.demo = demo;
        this.mapper = mapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String m = request.getMethod();
        return !demo.enabled() || "GET".equals(m) || "HEAD".equals(m) || "OPTIONS".equals(m);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var me = CurrentUser.find();
        if (me.isPresent() && demo.isDemoAccount(me.get().id())) {
            String path = request.getRequestURI();
            boolean locked = LOCKED_PREFIXES.stream().anyMatch(path::startsWith)
                    || (demo.isDemoAdmin(me.get().id()) && ADMIN_ALLOWED_WRITES.stream().noneMatch(path::startsWith));
            if (locked) {
                response.setStatus(403);
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                mapper.writeValue(response.getOutputStream(), ApiError.of(403, "DEMO_READ_ONLY",
                        demo.isDemoAdmin(me.get().id())
                                ? "The demo admin can look at everything but not change it, so the demo stays the same for every visitor."
                                : "This is a shared demo account, so its profile and password cannot be changed."));
                return;
            }
        }
        chain.doFilter(request, response);
    }
}
