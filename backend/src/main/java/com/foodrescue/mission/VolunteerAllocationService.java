package com.foodrescue.mission;

import com.foodrescue.common.Geo;
import com.foodrescue.common.TimeZones;
import com.foodrescue.mission.MissionDtos.VolunteerSuggestion;
import com.foodrescue.volunteer.VolunteerProfile;
import com.foodrescue.volunteer.VolunteerProfileRepository;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Ranks verified volunteers for a pickup. Score out of 100:
 * distance to pickup within the volunteer's own radius (50), available at this time (20),
 * current load (15: none active = 15, one = 8, more = 0), reliability = delivered / (delivered + failed) (15; no history = 10).
 * Volunteers outside their radius or with three or more active missions are not suggested.
 */
@Service
public class VolunteerAllocationService {
    static final EnumSet<MissionStatus> ACTIVE = EnumSet.of(MissionStatus.ASSIGNED, MissionStatus.PICKUP_STARTED, MissionStatus.COLLECTED);

    private final VolunteerProfileRepository volunteers;
    private final MissionRepository missions;

    public VolunteerAllocationService(VolunteerProfileRepository volunteers, MissionRepository missions) {
        this.volunteers = volunteers;
        this.missions = missions;
    }

    @Transactional(readOnly = true)
    public List<VolunteerSuggestion> suggest(double pickupLat, double pickupLon, Instant now, int limit) {
        ZonedDateTime local = now.atZone(TimeZones.APP);
        List<VolunteerSuggestion> out = new ArrayList<>();
        for (VolunteerProfile v : volunteers.findDispatchable()) {
            double km = Geo.distanceKm(pickupLat, pickupLon, v.getUser().getLatitude(), v.getUser().getLongitude());
            if (km > v.getServiceRadiusKm()) continue;
            long active = missions.countByVolunteerIdAndStatusIn(v.getUserId(), ACTIVE);
            if (active >= 3) continue;
            long delivered = missions.countByVolunteerIdAndStatusIn(v.getUserId(), EnumSet.of(MissionStatus.DELIVERED));
            long failed = missions.countByVolunteerIdAndStatusIn(v.getUserId(), EnumSet.of(MissionStatus.FAILED));
            boolean available = v.isAvailableAt(local.getDayOfWeek(), local.toLocalTime());
            out.add(score(v, km, available, active, delivered, failed));
        }
        out.sort(Comparator.comparingInt(VolunteerSuggestion::score).reversed()
                .thenComparingDouble(VolunteerSuggestion::distanceKm));
        return out.size() > limit ? out.subList(0, limit) : out;
    }

    static VolunteerSuggestion score(VolunteerProfile v, double km, boolean available, long active, long delivered, long failed) {
        List<String> reasons = new ArrayList<>();
        double pts = 50 * (1 - km / v.getServiceRadiusKm());
        reasons.add(String.format("%.1f km from pickup", km));
        if (available) {
            pts += 20;
            reasons.add("Available now");
        } else {
            reasons.add("Outside their stated hours");
        }
        pts += active == 0 ? 15 : active == 1 ? 8 : 0;
        reasons.add(active == 0 ? "No active missions" : active + " active mission(s)");
        Double reliability = null;
        if (delivered + failed == 0) {
            pts += 10;
            reasons.add("No completed missions yet");
        } else {
            reliability = (double) delivered / (delivered + failed);
            pts += 15 * reliability;
            reasons.add(Math.round(reliability * 100) + "% of missions delivered");
        }
        return new VolunteerSuggestion(v.getUserId(), v.getUser().getFullName(), v.getVehicleType().name(),
                Math.round(km * 10) / 10.0, (int) Math.round(pts), available, active, reliability, reasons);
    }
}
