package com.foodrescue.donation;

import com.foodrescue.common.Geo;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Flags a new listing that looks like one the same donor posted in the last 24 hours:
 * same category, similar title (word overlap), and within 200 m.
 */
@Component
public class DuplicateDetector {
    static final double TITLE_SIMILARITY = 0.6;
    static final double MAX_DISTANCE_KM = 0.2;

    public record Candidate(UUID id, String title, Donation.Category category, double lat, double lon,
                            Donation.Status status, Instant createdAt) {}

    public Optional<UUID> findDuplicate(String title, Donation.Category category, double lat, double lon,
                                        List<Candidate> recentByDonor, UUID excludeId, Instant now) {
        Set<String> words = words(title);
        return recentByDonor.stream()
                .filter(c -> !c.id().equals(excludeId))
                .filter(c -> c.status() == Donation.Status.AVAILABLE || c.status() == Donation.Status.PENDING_REVIEW)
                .filter(c -> c.createdAt().isAfter(now.minus(Duration.ofHours(24))))
                .filter(c -> c.category() == category)
                .filter(c -> Geo.distanceKm(lat, lon, c.lat(), c.lon()) <= MAX_DISTANCE_KM)
                .filter(c -> jaccard(words, words(c.title())) >= TITLE_SIMILARITY)
                .map(Candidate::id)
                .findFirst();
    }

    static Set<String> words(String s) {
        return Arrays.stream(s.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+"))
                .filter(w -> w.length() > 1)
                .collect(Collectors.toSet());
    }

    static double jaccard(Set<String> a, Set<String> b) {
        if (a.isEmpty() && b.isEmpty()) return 1;
        Set<String> inter = new HashSet<>(a);
        inter.retainAll(b);
        Set<String> union = new HashSet<>(a);
        union.addAll(b);
        return (double) inter.size() / union.size();
    }
}
