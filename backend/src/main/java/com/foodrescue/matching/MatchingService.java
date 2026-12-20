package com.foodrescue.matching;

import com.foodrescue.common.Geo;
import com.foodrescue.donation.Donation;
import com.foodrescue.donation.FoodMath;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Deterministic, explainable donation-to-recipient matching. No randomness and no external AI:
 * every point in the score comes from a rule listed in the breakdown.
 *
 * <pre>
 * Component            Max  Rule
 * Distance              30  30 x (1 - distance / service radius); outside the radius = not eligible
 * Deadline feasibility  20  slack = minutes left - (travel at 20 km/h + 20 min handling);
 *                           slack <= 0 = not eligible; 20 x min(1, slack / 120)
 * Quantity fit          20  20 x min(offer, need) / max(offer, need), in estimated kg; unknown need = 14
 * Food compatibility    15  diet, accepted categories and excluded allergens; any conflict = not eligible;
 *                           undeclared allergens when the recipient excludes some = 8
 * Capacity              15  15 x remaining capacity today / daily capacity; unknown capacity = 10
 * </pre>
 */
@Service
public class MatchingService {
    static final double TRAVEL_KMH = 20.0;
    static final long HANDLING_MINUTES = 20;

    /** What a recipient (NGO or individual) needs and can handle. */
    public record Requester(
            UUID userId, String name, double latitude, double longitude, int radiusKm,
            boolean vegOnly, Set<Donation.Category> acceptedCategories, Set<String> excludedAllergens,
            BigDecimal dailyCapacityKg, BigDecimal usedCapacityTodayKg) {

        public BigDecimal remainingCapacityKg() {
            if (dailyCapacityKg == null) return null;
            BigDecimal used = usedCapacityTodayKg == null ? BigDecimal.ZERO : usedCapacityTodayKg;
            return dailyCapacityKg.subtract(used).max(BigDecimal.ZERO);
        }
    }

    public record Component(String name, double points, double max, String explanation) {}

    public record MatchResult(UUID donationId, boolean eligible, int score, Double distanceKm,
                              String urgency, List<Component> breakdown, String reason) {}

    public MatchResult score(Donation d, Requester r, Instant now) {
        List<Component> parts = new ArrayList<>();
        double distance = Geo.distanceKm(d.getLatitude(), d.getLongitude(), r.latitude(), r.longitude());
        double roundedKm = Math.round(distance * 10) / 10.0;
        String urgency = d.urgency(now).name();

        // Food compatibility first: a conflict excludes the donation outright.
        String conflict = compatibilityConflict(d, r);
        if (conflict != null) return ineligible(d, roundedKm, urgency, conflict);

        // Distance
        if (distance > r.radiusKm()) {
            return ineligible(d, roundedKm, urgency, "Outside your " + r.radiusKm() + " km service radius (" + roundedKm + " km away).");
        }
        double distPts = 30 * (1 - distance / r.radiusKm());
        parts.add(new Component("Distance", distPts, 30, roundedKm + " km away, within your " + r.radiusKm() + " km radius."));

        // Deadline feasibility
        long minutesLeft = Duration.between(now, d.getCollectBy()).toMinutes();
        long travel = Math.round(distance / TRAVEL_KMH * 60) + HANDLING_MINUTES;
        long slack = minutesLeft - travel;
        if (slack <= 0) {
            return ineligible(d, roundedKm, urgency, "Cannot be reached before the collection deadline (about " + travel + " min needed, " + Math.max(0, minutesLeft) + " min left).");
        }
        double deadlinePts = 20 * Math.min(1.0, slack / 120.0);
        parts.add(new Component("Deadline", deadlinePts, 20, "About " + travel + " min to collect, " + minutesLeft + " min left before the deadline."));

        // Quantity fit
        BigDecimal offerKg = FoodMath.estimateKg(d, d.getAvailableQuantity());
        BigDecimal needKg = r.remainingCapacityKg();
        double qtyPts;
        String qtyText;
        if (needKg == null || needKg.signum() == 0 || offerKg.signum() == 0) {
            qtyPts = needKg != null && needKg.signum() == 0 ? 0 : 14;
            qtyText = needKg == null ? "No capacity set; neutral score." : needKg.signum() == 0 ? "Your capacity for today is used up." : "Offer size unknown.";
        } else {
            double offer = offerKg.doubleValue();
            double need = needKg.doubleValue();
            qtyPts = 20 * Math.min(offer, need) / Math.max(offer, need);
            qtyText = "Offers about " + offerKg.stripTrailingZeros().toPlainString() + " kg; you can take about "
                    + needKg.stripTrailingZeros().toPlainString() + " kg more today.";
        }
        parts.add(new Component("Quantity", qtyPts, 20, qtyText));

        // Compatibility (already known to have no conflict)
        boolean undeclaredAllergens = d.getAllergens() == null || d.getAllergens().isBlank();
        if (undeclaredAllergens && !r.excludedAllergens().isEmpty()) {
            parts.add(new Component("Compatibility", 8, 15, "Allergens not declared by the donor; check before serving."));
        } else {
            parts.add(new Component("Compatibility", 15, 15, "Matches your diet, category and allergen requirements."));
        }

        // Capacity
        double capPts;
        String capText;
        if (r.dailyCapacityKg() == null || r.dailyCapacityKg().signum() == 0) {
            capPts = 10;
            capText = "No daily capacity set; neutral score.";
        } else {
            double ratio = r.remainingCapacityKg().doubleValue() / r.dailyCapacityKg().doubleValue();
            capPts = 15 * ratio;
            capText = Math.round(ratio * 100) + "% of your daily capacity is still free.";
        }
        parts.add(new Component("Capacity", capPts, 15, capText));

        int total = (int) Math.round(parts.stream().mapToDouble(Component::points).sum());
        List<Component> rounded = parts.stream()
                .map(c -> new Component(c.name(), Math.round(c.points() * 10) / 10.0, c.max(), c.explanation()))
                .toList();
        return new MatchResult(d.getId(), true, Math.min(100, total), roundedKm, urgency, rounded, null);
    }

    /** Returns a human-readable reason if the donation cannot be used by this requester, else null. */
    static String compatibilityConflict(Donation d, Requester r) {
        if (r.vegOnly() && d.getDiet() == Donation.Diet.NON_VEG) return "You accept vegetarian food only.";
        if (!r.acceptedCategories().isEmpty() && !r.acceptedCategories().contains(d.getCategory())) {
            return "You do not accept " + d.getCategory().name().toLowerCase(Locale.ROOT).replace('_', ' ') + ".";
        }
        Set<String> present = parseCsv(d.getAllergens());
        for (String a : r.excludedAllergens()) {
            if (present.contains(a)) return "Contains " + a.toLowerCase(Locale.ROOT).replace('_', ' ') + ", which you exclude.";
        }
        return null;
    }

    private static MatchResult ineligible(Donation d, double km, String urgency, String reason) {
        return new MatchResult(d.getId(), false, 0, km, urgency, List.of(), reason);
    }

    public static Set<String> parseCsv(String csv) {
        if (csv == null || csv.isBlank()) return Set.of();
        return Arrays.stream(csv.split(",")).map(s -> s.trim().toUpperCase(Locale.ROOT))
                .filter(s -> !s.isEmpty()).collect(Collectors.toSet());
    }

    public static Set<Donation.Category> parseCategories(String csv) {
        return parseCsv(csv).stream().map(s -> {
            try {
                return Donation.Category.valueOf(s);
            } catch (IllegalArgumentException e) {
                return null;
            }
        }).filter(java.util.Objects::nonNull).collect(Collectors.toSet());
    }
}
