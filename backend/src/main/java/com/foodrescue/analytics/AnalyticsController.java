package com.foodrescue.analytics;

import com.foodrescue.analytics.AnalyticsService.AdminOverview;
import com.foodrescue.analytics.AnalyticsService.Forecast;
import com.foodrescue.analytics.AnalyticsService.MyDashboard;
import com.foodrescue.analytics.AnalyticsService.OrganizationPerformance;
import com.foodrescue.analytics.AnalyticsService.PublicImpact;
import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.common.CurrentUser;
import com.foodrescue.common.TimeZones;
import com.foodrescue.user.Role;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.*;

@RestController
public class AnalyticsController {
    private final AnalyticsService service;

    public AnalyticsController(AnalyticsService service) {
        this.service = service;
    }

    /** Figures for the public website's impact page. */
    @GetMapping("/api/public/impact")
    public PublicImpact publicImpact() {
        return service.publicImpact();
    }

    /** The signed-in user's own impact and activity; what is counted depends on their role. */
    @GetMapping("/api/analytics/me")
    public MyDashboard me() {
        return service.myDashboard(CurrentUser.require());
    }

    /** Demand forecast for the signed-in NGO or recipient's own reservations. */
    @GetMapping("/api/analytics/forecast")
    public Forecast myForecast() {
        AuthUser me = CurrentUser.require();
        if (me.role() != Role.NGO && me.role() != Role.RECIPIENT) {
            throw ApiException.forbidden("Demand forecasts are for NGOs and recipients.");
        }
        return service.forecast(me.id());
    }

    @GetMapping("/api/analytics/me/impact.csv")
    public void myImpactCsv(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                            HttpServletResponse response) throws IOException {
        AuthUser me = CurrentUser.require();
        AnalyticsService.resolveRange(from, to);
        csv(response, "my-impact");
        service.writeImpactCsv(me, from, to, response.getWriter());
    }

    // ---- admin (the /api/admin/** path is restricted to ADMIN in SecurityConfig)

    @GetMapping("/api/admin/analytics/overview")
    public AdminOverview overview() {
        return service.adminOverview();
    }

    @GetMapping("/api/admin/analytics/organizations")
    public List<OrganizationPerformance> organizations(@RequestParam(defaultValue = "90") int days) {
        return service.organizationPerformance(days);
    }

    /** Platform-wide forecast, or one requester's when requesterId is given. */
    @GetMapping("/api/admin/analytics/forecast")
    public Forecast forecast(@RequestParam(required = false) UUID requesterId) {
        return service.forecast(requesterId);
    }

    @GetMapping("/api/admin/reports/impact.csv")
    public void impactCsv(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                          @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                          HttpServletResponse response) throws IOException {
        AuthUser me = CurrentUser.require();
        AnalyticsService.resolveRange(from, to);
        csv(response, "impact");
        service.writeImpactCsv(me, from, to, response.getWriter());
    }

    @GetMapping("/api/admin/reports/organizations.csv")
    public void organizationsCsv(@RequestParam(defaultValue = "90") int days, HttpServletResponse response) throws IOException {
        csv(response, "organizations");
        service.writeOrganizationCsv(days, response.getWriter());
    }

    private static void csv(HttpServletResponse response, String name) {
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType("text/csv");
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION,
                "attachment; filename=\"foodrescue-" + name + "-" + LocalDate.now(TimeZones.APP) + ".csv\"");
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
    }
}
