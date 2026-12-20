package com.foodrescue.analytics;

import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.common.Csv;
import com.foodrescue.common.TimeZones;
import com.foodrescue.donation.FoodMath;
import com.foodrescue.reservation.Reservation;
import com.foodrescue.reservation.ReservationRepository;
import com.foodrescue.review.ReviewService;
import com.foodrescue.user.Role;
import java.io.IOException;
import java.io.Writer;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Impact and operations figures. Every impact number comes from impact_records, which is written once per
 * delivered mission; nothing is estimated from listings that were never delivered.
 *
 * SQL text here is built only from fixed fragments in this class (see {@link Scope}); every value a caller
 * supplies is a bound parameter.
 */
@Service
public class AnalyticsService {

    public static final String METHODOLOGY =
            "Figures count only food that was delivered and confirmed. Weight is the donor's stated weight, or a "
            + "standard weight per unit when none was given; meals assume " + FoodMath.KG_PER_MEAL + " kg of food per meal.";

    static final int MIN_FORECAST_DAYS = 28;
    static final int FORECAST_WINDOW_DAYS = 56;
    private static final Duration PUBLIC_CACHE_TTL = Duration.ofMinutes(5);
    private static final int TREND_WEEKS = 12;

    /** Whose deliveries an impact query counts. */
    enum Scope {
        ALL("TRUE"),
        DONOR("i.donor_id = :id"),
        RECIPIENT("i.recipient_id = :id"),
        VOLUNTEER("i.mission_id IN (SELECT m.id FROM missions m WHERE m.volunteer_id = :id)");

        final String sql;
        Scope(String sql) { this.sql = sql; }

        static Scope forRole(Role role) {
            return switch (role) {
                case INDIVIDUAL_DONOR, BUSINESS_DONOR -> DONOR;
                case NGO, RECIPIENT -> RECIPIENT;
                case VOLUNTEER -> VOLUNTEER;
                case ADMIN -> ALL;
            };
        }
    }

    // ------------------------------------------------------------------ DTOs

    public record Totals(long deliveries, BigDecimal kg, BigDecimal meals, long donors, long recipients) {}

    public record CategoryRow(String category, long deliveries, BigDecimal kg, BigDecimal meals) {}

    public record WeekRow(LocalDate weekStart, long deliveries, BigDecimal kg, BigDecimal meals) {}

    public record ImpactSummary(Totals allTime, Totals last30Days, List<CategoryRow> byCategory, List<WeekRow> weekly) {}

    public record PublicImpact(ImpactSummary impact, long verifiedNgos, long activeVolunteers30Days,
                               String methodology, Instant generatedAt) {}

    public record MyDashboard(String scope, ImpactSummary impact, Map<String, Object> activity,
                              ReviewService.RatingSummary rating, String methodology) {}

    public record AdminOverview(ImpactSummary impact, Map<String, Long> usersByRole, Map<String, Long> donationsByStatus,
                                Map<String, Long> missionsByStatus, long activeDonors30Days, long activeVolunteers30Days,
                                BigDecimal fulfilmentRate30Days, BigDecimal expiryRate30Days,
                                BigDecimal avgMinutesAssignToCollect30Days, String methodology) {}

    public record OrganizationPerformance(UUID organizationId, String name, String type, String city,
                                          String verificationStatus, long reservations, long reservationsExpired,
                                          long reservationsCancelled, BigDecimal holdExpiryRate,
                                          long deliveriesReceived, BigDecimal kgReceived,
                                          long deliveriesDonated, BigDecimal kgDonated,
                                          BigDecimal averageRating, long ratingCount) {}

    public record DayForecast(LocalDate date, String weekday, BigDecimal expectedKg, BigDecimal expectedMeals,
                              Map<String, BigDecimal> kgByCategory) {}

    public record Forecast(boolean available, String message, int daysOfHistory, String confidence,
                           List<DayForecast> nextSevenDays, String method) {}

    private record CachedPublic(PublicImpact value, Instant at) {}

    // ------------------------------------------------------------------

    private final NamedParameterJdbcTemplate jdbc;
    private final ReservationRepository reservations;
    private final ReviewService reviews;
    private final AtomicReference<CachedPublic> publicCache = new AtomicReference<>();

    public AnalyticsService(NamedParameterJdbcTemplate jdbc, ReservationRepository reservations, ReviewService reviews) {
        this.jdbc = jdbc;
        this.reservations = reservations;
        this.reviews = reviews;
    }

    /** Shown on the public website; cached for five minutes so it cannot be used to load the database. */
    public PublicImpact publicImpact() {
        CachedPublic c = publicCache.get();
        Instant now = Instant.now();
        if (c != null && c.at().plus(PUBLIC_CACHE_TTL).isAfter(now)) return c.value();
        MapSqlParameterSource p = params(null).addValue("since", ts(now.minus(Duration.ofDays(30))));
        long ngos = count("SELECT count(*) FROM organizations WHERE type = 'NGO' AND verification_status = 'VERIFIED'", p);
        long volunteers = count("""
                SELECT count(DISTINCT volunteer_id) FROM missions
                 WHERE volunteer_id IS NOT NULL AND status = 'DELIVERED' AND delivered_at >= :since
                """, p);
        PublicImpact value = new PublicImpact(summary(Scope.ALL, null, now), ngos, volunteers, METHODOLOGY, now);
        publicCache.set(new CachedPublic(value, now));
        return value;
    }

    @Transactional(readOnly = true)
    public MyDashboard myDashboard(AuthUser me) {
        Instant now = Instant.now();
        Scope scope = Scope.forRole(me.role());
        MapSqlParameterSource p = params(me.id());
        Map<String, Object> activity = new LinkedHashMap<>();
        switch (scope) {
            case DONOR -> {
                Map<String, Long> byStatus = grouped("SELECT status, count(*) FROM donations WHERE donor_id = :id GROUP BY status", p);
                activity.put("listingsCreated", byStatus.values().stream().mapToLong(Long::longValue).sum());
                activity.put("listingsByStatus", byStatus);
                long completed = byStatus.getOrDefault("COMPLETED", 0L);
                long expired = byStatus.getOrDefault("EXPIRED", 0L);
                activity.put("expiryRate", rate(expired, completed + expired));
            }
            case RECIPIENT -> {
                Map<String, Long> byStatus = grouped("SELECT status, count(*) FROM reservations WHERE requester_id = :id GROUP BY status", p);
                activity.put("reservationsMade", byStatus.values().stream().mapToLong(Long::longValue).sum());
                activity.put("reservationsByStatus", byStatus);
            }
            case VOLUNTEER -> {
                Map<String, Long> byStatus = grouped("SELECT status, count(*) FROM missions WHERE volunteer_id = :id GROUP BY status", p);
                activity.put("missionsByStatus", byStatus);
                long delivered = byStatus.getOrDefault("DELIVERED", 0L);
                long failed = byStatus.getOrDefault("FAILED", 0L);
                activity.put("successRate", rate(delivered, delivered + failed));
                activity.put("avgMinutesAssignToCollect", decimal(jdbc.queryForObject("""
                        SELECT avg(extract(epoch FROM (collected_at - assigned_at)) / 60) FROM missions
                         WHERE volunteer_id = :id AND assigned_at IS NOT NULL AND collected_at IS NOT NULL
                        """, p, Object.class), 0));
            }
            case ALL -> { }
        }
        return new MyDashboard(scope.name(), summary(scope, me.id(), now), activity, reviews.summary(me.id()), METHODOLOGY);
    }

    @Transactional(readOnly = true)
    public AdminOverview adminOverview() {
        Instant now = Instant.now();
        MapSqlParameterSource p = params(null).addValue("since", ts(now.minus(Duration.ofDays(30))));
        long activeDonors = count("SELECT count(DISTINCT donor_id) FROM donations WHERE created_at >= :since", p);
        long activeVolunteers = count("""
                SELECT count(DISTINCT volunteer_id) FROM missions WHERE volunteer_id IS NOT NULL AND updated_at >= :since
                """, p);
        Map<String, Long> finished = grouped("""
                SELECT status, count(*) FROM missions
                 WHERE status IN ('DELIVERED','FAILED','CANCELLED') AND updated_at >= :since GROUP BY status
                """, p);
        long delivered = finished.getOrDefault("DELIVERED", 0L);
        Map<String, Long> closedListings = grouped("""
                SELECT status, count(*) FROM donations
                 WHERE status IN ('COMPLETED','EXPIRED') AND collect_by >= :since GROUP BY status
                """, p);
        long expired = closedListings.getOrDefault("EXPIRED", 0L);
        Object avgPickup = jdbc.queryForObject("""
                SELECT avg(extract(epoch FROM (collected_at - assigned_at)) / 60) FROM missions
                 WHERE assigned_at IS NOT NULL AND collected_at IS NOT NULL AND collected_at >= :since
                """, p, Object.class);
        return new AdminOverview(summary(Scope.ALL, null, now),
                grouped("SELECT role, count(*) FROM users GROUP BY role", p),
                grouped("SELECT status, count(*) FROM donations GROUP BY status", p),
                grouped("SELECT status, count(*) FROM missions GROUP BY status", p),
                activeDonors, activeVolunteers,
                rate(delivered, finished.values().stream().mapToLong(Long::longValue).sum()),
                rate(expired, expired + closedListings.getOrDefault("COMPLETED", 0L)),
                decimal(avgPickup, 0), METHODOLOGY);
    }

    /** One row per organization for the chosen period, busiest first (at most 500). */
    @Transactional(readOnly = true)
    public List<OrganizationPerformance> organizationPerformance(int days) {
        int d = Math.min(Math.max(days, 1), 366);
        MapSqlParameterSource p = params(null).addValue("since", ts(Instant.now().minus(Duration.ofDays(d))));
        return jdbc.query("""
                SELECT o.id, o.name, o.type, o.city, o.verification_status,
                       coalesce(res.total, 0) AS res_total, coalesce(res.expired, 0) AS res_expired,
                       coalesce(res.cancelled, 0) AS res_cancelled,
                       coalesce(rec.deliveries, 0) AS rec_deliveries, coalesce(rec.kg, 0) AS rec_kg,
                       coalesce(don.deliveries, 0) AS don_deliveries, coalesce(don.kg, 0) AS don_kg,
                       rv.avg_rating, coalesce(rv.n, 0) AS rating_count
                  FROM organizations o
                  LEFT JOIN (SELECT requester_id, count(*) AS total,
                                    count(*) FILTER (WHERE status = 'EXPIRED') AS expired,
                                    count(*) FILTER (WHERE status = 'CANCELLED') AS cancelled
                               FROM reservations WHERE created_at >= :since GROUP BY requester_id) res
                         ON res.requester_id = o.owner_id
                  LEFT JOIN (SELECT recipient_id, count(*) AS deliveries, sum(estimated_kg) AS kg
                               FROM impact_records WHERE delivered_at >= :since GROUP BY recipient_id) rec
                         ON rec.recipient_id = o.owner_id
                  LEFT JOIN (SELECT donor_id, count(*) AS deliveries, sum(estimated_kg) AS kg
                               FROM impact_records WHERE delivered_at >= :since GROUP BY donor_id) don
                         ON don.donor_id = o.owner_id
                  LEFT JOIN (SELECT subject_id, avg(rating) AS avg_rating, count(*) AS n
                               FROM reviews GROUP BY subject_id) rv
                         ON rv.subject_id = o.owner_id
                 ORDER BY coalesce(rec.kg, 0) + coalesce(don.kg, 0) DESC, o.name
                 LIMIT 500
                """, p, (rs, i) -> {
            long total = rs.getLong("res_total");
            long exp = rs.getLong("res_expired");
            return new OrganizationPerformance(rs.getObject("id", UUID.class), rs.getString("name"),
                    rs.getString("type"), rs.getString("city"), rs.getString("verification_status"),
                    total, exp, rs.getLong("res_cancelled"), rate(exp, total),
                    rs.getLong("rec_deliveries"), scale(rs.getBigDecimal("rec_kg"), 1),
                    rs.getLong("don_deliveries"), scale(rs.getBigDecimal("don_kg"), 1),
                    decimal(rs.getObject("avg_rating"), 1), rs.getLong("rating_count"));
        });
    }

    // ------------------------------------------------------------------ demand forecast

    /**
     * Expected demand for the next seven days, by weekday, from up to eight weeks of confirmed reservations.
     * Needs at least four weeks of history; with less, it says so instead of guessing.
     */
    @Transactional(readOnly = true)
    public Forecast forecast(UUID requesterId) {
        String method = "Average kilograms reserved (confirmed or completed) on the same weekday over the last "
                + "up to " + (FORECAST_WINDOW_DAYS / 7) + " weeks, India time. Days of the week with no reservations count as zero.";
        MapSqlParameterSource p = params(requesterId);
        String who = requesterId == null ? "" : " AND requester_id = :id";
        Timestamp first = jdbc.queryForObject(
                "SELECT min(created_at) FROM reservations WHERE status IN ('CONFIRMED','COMPLETED')" + who, p, Timestamp.class);
        LocalDate today = LocalDate.now(TimeZones.APP);
        int history = first == null ? 0
                : (int) ChronoUnit.DAYS.between(first.toInstant().atZone(TimeZones.APP).toLocalDate(), today);
        if (history < MIN_FORECAST_DAYS) {
            return new Forecast(false, "A forecast needs at least " + (MIN_FORECAST_DAYS / 7) + " weeks of reservations. "
                    + "There are " + history + " days so far.", history, null, List.of(), method);
        }

        // Whole days only: from the start of the window up to yesterday.
        LocalDate end = today.minusDays(1);
        LocalDate start = today.minusDays(Math.min(history, FORECAST_WINDOW_DAYS));
        Map<DayOfWeek, Integer> occurrences = new EnumMap<>(DayOfWeek.class);
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) occurrences.merge(d.getDayOfWeek(), 1, Integer::sum);

        Map<DayOfWeek, Map<String, BigDecimal>> kg = new EnumMap<>(DayOfWeek.class);
        Instant since = start.atStartOfDay(TimeZones.APP).toInstant();
        for (Reservation r : reservations.findForDemand(since, requesterId)) {
            LocalDate day = r.getCreatedAt().atZone(TimeZones.APP).toLocalDate();
            if (day.isAfter(end)) continue;
            kg.computeIfAbsent(day.getDayOfWeek(), k -> new HashMap<>())
              .merge(r.getDonation().getCategory().name(), FoodMath.estimateKg(r.getDonation(), r.getQuantity()), BigDecimal::add);
        }

        List<DayForecast> next = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            LocalDate date = today.plusDays(i);
            DayOfWeek dow = date.getDayOfWeek();
            BigDecimal n = BigDecimal.valueOf(occurrences.getOrDefault(dow, 1));
            Map<String, BigDecimal> byCat = new LinkedHashMap<>();
            kg.getOrDefault(dow, Map.of()).entrySet().stream()
              .sorted(Map.Entry.<String, BigDecimal>comparingByValue().reversed())
              .forEach(e -> byCat.put(e.getKey(), e.getValue().divide(n, 1, RoundingMode.HALF_UP)));
            BigDecimal total = byCat.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add).setScale(1, RoundingMode.HALF_UP);
            next.add(new DayForecast(date, dow.getDisplayName(TextStyle.FULL, Locale.ENGLISH), total,
                    total.divide(FoodMath.KG_PER_MEAL, 0, RoundingMode.HALF_UP), byCat));
        }
        String confidence = history >= FORECAST_WINDOW_DAYS ? "MEDIUM" : "LOW";
        return new Forecast(true, null, history, confidence, next, method);
    }

    // ------------------------------------------------------------------ CSV reports

    /** Delivered-food report, one row per delivery. Admins get every row with names; others only their own. */
    @Transactional(readOnly = true)
    public void writeImpactCsv(AuthUser me, LocalDate from, LocalDate to, Writer out) throws IOException {
        LocalDate[] range = resolveRange(from, to);
        LocalDate f = range[0];
        LocalDate t = range[1];

        boolean admin = me.role() == Role.ADMIN;
        Scope scope = Scope.forRole(me.role());
        MapSqlParameterSource p = params(me.id())
                .addValue("from", ts(f.atStartOfDay(TimeZones.APP).toInstant()))
                .addValue("to", ts(t.plusDays(1).atStartOfDay(TimeZones.APP).toInstant()));
        List<String> header = new ArrayList<>(List.of("delivered_at_ist", "mission_id", "donation_id", "listing",
                "category", "quantity", "unit", "estimated_kg", "estimated_meals", "organization"));
        if (admin) header.addAll(List.of("donor", "recipient"));
        out.write(Csv.row(header));
        jdbc.query("""
                SELECT i.delivered_at, i.mission_id, i.donation_id, d.title, i.category, i.quantity, i.quantity_unit,
                       i.estimated_kg, i.estimated_meals, o.name AS org_name, du.full_name AS donor_name,
                       ru.full_name AS recipient_name
                  FROM impact_records i
                  JOIN donations d ON d.id = i.donation_id
                  JOIN users du ON du.id = i.donor_id
                  JOIN users ru ON ru.id = i.recipient_id
                  LEFT JOIN organizations o ON o.id = i.organization_id
                 WHERE\s""" + scope.sql + """
                    AND i.delivered_at >= :from AND i.delivered_at < :to
                 ORDER BY i.delivered_at
                """, p, rs -> {
            List<Object> row = new ArrayList<>(List.of(
                    rs.getTimestamp("delivered_at").toInstant().atZone(TimeZones.APP).toLocalDateTime().withNano(0).toString(),
                    rs.getObject("mission_id"), rs.getObject("donation_id"), rs.getString("title"),
                    rs.getString("category"), rs.getBigDecimal("quantity"), rs.getString("quantity_unit"),
                    rs.getBigDecimal("estimated_kg"), rs.getBigDecimal("estimated_meals")));
            row.add(rs.getString("org_name"));
            if (admin) {
                row.add(rs.getString("donor_name"));
                row.add(rs.getString("recipient_name"));
            }
            try {
                out.write(Csv.row(row));
            } catch (IOException e) {
                throw new java.io.UncheckedIOException(e);
            }
        });
    }

    public void writeOrganizationCsv(int days, Writer out) throws IOException {
        out.write(Csv.row(List.of("organization_id", "name", "type", "city", "verification_status", "reservations",
                "reservations_expired", "reservations_cancelled", "hold_expiry_rate", "deliveries_received", "kg_received",
                "deliveries_donated", "kg_donated", "average_rating", "rating_count")));
        for (OrganizationPerformance o : organizationPerformance(days)) {
            out.write(Csv.row(java.util.Arrays.asList(o.organizationId(), o.name(), o.type(), o.city(),
                    o.verificationStatus(), o.reservations(), o.reservationsExpired(), o.reservationsCancelled(),
                    o.holdExpiryRate(), o.deliveriesReceived(), o.kgReceived(), o.deliveriesDonated(), o.kgDonated(),
                    o.averageRating(), o.ratingCount())));
        }
    }

    /** Defaults to the last 30 days; rejects reversed ranges and ranges over a year. Call before writing headers. */
    public static LocalDate[] resolveRange(LocalDate from, LocalDate to) {
        LocalDate t = to != null ? to : LocalDate.now(TimeZones.APP);
        LocalDate f = from != null ? from : t.minusDays(30);
        if (t.isBefore(f)) throw ApiException.badRequest("INVALID_RANGE", "The end date is before the start date.");
        if (ChronoUnit.DAYS.between(f, t) > 366) throw ApiException.badRequest("INVALID_RANGE", "Choose a period of at most one year.");
        return new LocalDate[] { f, t };
    }

    // ------------------------------------------------------------------ shared queries

    private ImpactSummary summary(Scope scope, UUID id, Instant now) {
        MapSqlParameterSource all = params(id).addValue("since", ts(Instant.EPOCH));
        MapSqlParameterSource recent = params(id).addValue("since", ts(now.minus(Duration.ofDays(30))));
        LocalDate firstWeek = LocalDate.now(TimeZones.APP).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
                .minusWeeks(TREND_WEEKS - 1);
        MapSqlParameterSource trend = params(id).addValue("since", ts(firstWeek.atStartOfDay(TimeZones.APP).toInstant()));

        List<CategoryRow> byCategory = jdbc.query("""
                SELECT i.category, count(*) AS n, sum(i.estimated_kg) AS kg, sum(i.estimated_meals) AS meals
                  FROM impact_records i WHERE\s""" + scope.sql + """
                   AND i.delivered_at >= :since
                 GROUP BY i.category ORDER BY kg DESC
                """, all, (rs, i) -> new CategoryRow(rs.getString("category"), rs.getLong("n"),
                        scale(rs.getBigDecimal("kg"), 1), scale(rs.getBigDecimal("meals"), 0)));

        Map<LocalDate, WeekRow> weeks = new LinkedHashMap<>();
        for (int w = 0; w < TREND_WEEKS; w++) {
            LocalDate start = firstWeek.plusWeeks(w);
            weeks.put(start, new WeekRow(start, 0, BigDecimal.ZERO, BigDecimal.ZERO));
        }
        jdbc.query("""
                SELECT to_char(date_trunc('week', i.delivered_at AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD') AS wk,
                       count(*) AS n, sum(i.estimated_kg) AS kg, sum(i.estimated_meals) AS meals
                  FROM impact_records i WHERE\s""" + scope.sql + """
                   AND i.delivered_at >= :since
                 GROUP BY 1
                """, trend, rs -> {
            LocalDate wk = LocalDate.parse(rs.getString("wk"));
            WeekRow row = new WeekRow(wk, rs.getLong("n"), scale(rs.getBigDecimal("kg"), 1), scale(rs.getBigDecimal("meals"), 0));
            weeks.computeIfPresent(wk, (k, v) -> row);
        });

        return new ImpactSummary(totals(scope, all), totals(scope, recent), byCategory, List.copyOf(weeks.values()));
    }

    private Totals totals(Scope scope, MapSqlParameterSource p) {
        return jdbc.queryForObject("""
                SELECT count(*) AS n, coalesce(sum(i.estimated_kg), 0) AS kg, coalesce(sum(i.estimated_meals), 0) AS meals,
                       count(DISTINCT i.donor_id) AS donors, count(DISTINCT i.recipient_id) AS recipients
                  FROM impact_records i WHERE\s""" + scope.sql + """
                   AND i.delivered_at >= :since
                """, p, (rs, i) -> new Totals(rs.getLong("n"), scale(rs.getBigDecimal("kg"), 1),
                        scale(rs.getBigDecimal("meals"), 0), rs.getLong("donors"), rs.getLong("recipients")));
    }

    private Map<String, Long> grouped(String sql, MapSqlParameterSource p) {
        Map<String, Long> out = new LinkedHashMap<>();
        jdbc.query(sql, p, rs -> { out.put(rs.getString(1), rs.getLong(2)); });
        return out;
    }

    private long count(String sql, MapSqlParameterSource p) {
        Long n = jdbc.queryForObject(sql, p, Long.class);
        return n == null ? 0 : n;
    }

    private static MapSqlParameterSource params(UUID id) {
        return new MapSqlParameterSource("id", id);
    }

    /** The PostgreSQL driver does not bind java.time.Instant; Timestamp is exact for timestamptz. */
    private static Timestamp ts(Instant i) {
        return Timestamp.from(i);
    }

    /** Share as a fraction 0-1 with three decimals, or null when there is nothing to divide by. */
    static BigDecimal rate(long part, long whole) {
        return whole == 0 ? null : BigDecimal.valueOf(part).divide(BigDecimal.valueOf(whole), 3, RoundingMode.HALF_UP);
    }

    private static BigDecimal scale(BigDecimal v, int places) {
        return v == null ? BigDecimal.ZERO.setScale(places) : v.setScale(places, RoundingMode.HALF_UP);
    }

    private static BigDecimal decimal(Object v, int places) {
        if (v == null) return null;
        BigDecimal b = v instanceof BigDecimal bd ? bd : new BigDecimal(v.toString());
        return b.setScale(places, RoundingMode.HALF_UP);
    }
}
