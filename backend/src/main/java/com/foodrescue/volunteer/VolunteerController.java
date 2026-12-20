package com.foodrescue.volunteer;

import com.foodrescue.audit.AuditService;
import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.common.CurrentUser;
import com.foodrescue.common.Geo;
import com.foodrescue.mission.MissionRepository;
import com.foodrescue.mission.MissionStatus;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
public class VolunteerController {
    static final Set<String> DAYS = Set.of("MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN");

    private final VolunteerProfileRepository volunteers;
    private final MissionRepository missions;
    private final AuditService audit;

    public VolunteerController(VolunteerProfileRepository volunteers, MissionRepository missions, AuditService audit) {
        this.volunteers = volunteers;
        this.missions = missions;
        this.audit = audit;
    }

    public record VolunteerDto(UUID userId, String fullName, String vehicleType, List<String> availableDays,
                               LocalTime availableFrom, LocalTime availableTo, int serviceRadiusKm, String bio,
                               String verificationStatus, boolean acceptingMissions, long deliveredMissions,
                               long failedMissions) {}

    public record VolunteerUpdate(
            @NotNull VolunteerProfile.VehicleType vehicleType,
            @NotNull @Size(min = 1, max = 7) List<String> availableDays,
            LocalTime availableFrom,
            LocalTime availableTo,
            @Min(1) @Max(100) int serviceRadiusKm,
            @Size(max = 500) String bio,
            boolean acceptingMissions) {}

    public record NearbyVolunteer(UUID userId, String firstName, String vehicleType, double approxLatitude,
                                  double approxLongitude, double distanceKm) {}

    @GetMapping("/api/volunteers/me")
    @Transactional(readOnly = true)
    public VolunteerDto me() {
        return toDto(mine(CurrentUser.require()));
    }

    @PutMapping("/api/volunteers/me")
    @Transactional
    public VolunteerDto update(@Valid @RequestBody VolunteerUpdate req) {
        AuthUser me = CurrentUser.require();
        VolunteerProfile v = mine(me);
        List<String> days = req.availableDays().stream().map(d -> d.trim().toUpperCase(Locale.ROOT)).distinct().toList();
        if (!DAYS.containsAll(days)) throw ApiException.badRequest("INVALID_DAYS", "Use MON, TUE, WED, THU, FRI, SAT or SUN.");
        if ((req.availableFrom() == null) != (req.availableTo() == null)) {
            throw ApiException.badRequest("INVALID_HOURS", "Give both a start and an end time, or neither.");
        }
        v.setVehicleType(req.vehicleType());
        v.setAvailableDays(String.join(",", days));
        v.setAvailableFrom(req.availableFrom());
        v.setAvailableTo(req.availableTo());
        v.setServiceRadiusKm(req.serviceRadiusKm());
        v.setBio(req.bio() == null || req.bio().isBlank() ? null : req.bio().trim());
        v.setAcceptingMissions(req.acceptingMissions());
        audit.record(me.id(), "VOLUNTEER_PROFILE_UPDATED", "VOLUNTEER", me.id(), null);
        return toDto(v);
    }

    /** For NGO coordinators and admins: verified volunteers near a point, with approximate locations only. */
    @GetMapping("/api/volunteers/nearby")
    @Transactional(readOnly = true)
    public List<NearbyVolunteer> nearby(@RequestParam double lat, @RequestParam double lng,
                                        @RequestParam(defaultValue = "10") double radiusKm) {
        AuthUser me = CurrentUser.require();
        if (me.role() != Role.NGO && me.role() != Role.ADMIN) throw ApiException.forbidden("Only NGOs and admins can see nearby volunteers.");
        double r = Math.min(Math.max(radiusKm, 1), 50);
        return volunteers.findDispatchable().stream()
                .map(v -> {
                    User u = v.getUser();
                    double km = Geo.distanceKm(lat, lng, u.getLatitude(), u.getLongitude());
                    return new NearbyVolunteer(u.getId(), u.getFullName().trim().split("\\s+")[0], v.getVehicleType().name(),
                            Geo.approximate(u.getLatitude()), Geo.approximate(u.getLongitude()), Math.round(km * 10) / 10.0);
                })
                .filter(n -> n.distanceKm() <= r)
                .sorted(Comparator.comparingDouble(NearbyVolunteer::distanceKm))
                .limit(100)
                .toList();
    }

    private VolunteerProfile mine(AuthUser me) {
        if (me.role() != Role.VOLUNTEER) throw ApiException.forbidden("Only volunteers have a volunteer profile.");
        return volunteers.findById(me.id()).orElseThrow(() -> ApiException.notFound("Volunteer profile"));
    }

    VolunteerDto toDto(VolunteerProfile v) {
        return new VolunteerDto(v.getUserId(), v.getUser().getFullName(), v.getVehicleType().name(),
                List.of(v.getAvailableDays().split(",")), v.getAvailableFrom(), v.getAvailableTo(), v.getServiceRadiusKm(),
                v.getBio(), v.getVerificationStatus().name(), v.isAcceptingMissions(),
                missions.countByVolunteerIdAndStatusIn(v.getUserId(), EnumSet.of(MissionStatus.DELIVERED)),
                missions.countByVolunteerIdAndStatusIn(v.getUserId(), EnumSet.of(MissionStatus.FAILED)));
    }
}
