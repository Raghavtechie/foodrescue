package com.foodrescue.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.foodrescue.common.ApiError;
import com.foodrescue.config.AppProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Fixed-window, per-IP rate limit for credential endpoints (login, register, password reset)
 * to slow down brute-force and enumeration. In-memory: fine for a single instance; use Redis
 * or the gateway for a multi-instance deployment.
 */
@Component
public class AuthRateLimitFilter extends OncePerRequestFilter {
    private final int limitPerMinute;
    private final ObjectMapper objectMapper;
    private final Map<String, AtomicInteger> counters = new ConcurrentHashMap<>();

    public AuthRateLimitFilter(AppProperties props, ObjectMapper objectMapper) {
        this.limitPerMinute = props.rateLimit().authRequestsPerMinute();
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return !"POST".equals(request.getMethod()) || !(path.equals("/api/auth/login")
                || path.equals("/api/auth/register")
                || path.equals("/api/auth/forgot-password")
                || path.equals("/api/auth/reset-password"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String key = request.getRemoteAddr() + "|" + request.getRequestURI();
        int count = counters.computeIfAbsent(key, k -> new AtomicInteger()).incrementAndGet();
        if (count > limitPerMinute) {
            response.setStatus(429);
            response.setHeader("Retry-After", "60");
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            objectMapper.writeValue(response.getOutputStream(),
                    ApiError.of(429, "RATE_LIMITED", "Too many attempts. Please wait a minute and try again."));
            return;
        }
        chain.doFilter(request, response);
    }

    @Scheduled(fixedRate = 60_000)
    void resetWindow() {
        counters.clear();
    }
}
