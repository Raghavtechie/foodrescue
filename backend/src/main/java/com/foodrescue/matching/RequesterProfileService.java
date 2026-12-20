package com.foodrescue.matching;

import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.TimeZones;
import com.foodrescue.donation.FoodMath;
import com.foodrescue.matching.MatchingService.Requester;
import com.foodrescue.organization.Organization;
import com.foodrescue.organization.OrganizationRepository;
import com.foodrescue.reservation.Reservation;
import com.foodrescue.reservation.ReservationRepository;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import com.foodrescue.user.UserRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Builds the matching profile (location, preferences, capacity) for an NGO or individual recipient. */
@Service
public class RequesterProfileService {
    static final int RECIPIENT_RADIUS_KM = 10;

    private final UserRepository users;
    private final OrganizationRepository organizations;
    private final ReservationRepository reservations;

    public RequesterProfileService(UserRepository users, OrganizationRepository organizations,
                                   ReservationRepository reservations) {
        this.users = users;
        this.organizations = organizations;
        this.reservations = reservations;
    }

    @Transactional(readOnly = true)
    public Optional<Requester> forUser(AuthUser auth) {
        if (auth == null || (auth.role() != Role.NGO && auth.role() != Role.RECIPIENT)) return Optional.empty();
        User user = users.findById(auth.id()).orElse(null);
        if (user == null) return Optional.empty();

        if (auth.role() == Role.NGO) {
            Organization org = organizations.findByOwnerId(user.getId()).orElse(null);
            if (org == null) return Optional.empty();
            Double lat = org.getLatitude() != null ? org.getLatitude() : user.getLatitude();
            Double lon = org.getLongitude() != null ? org.getLongitude() : user.getLongitude();
            if (lat == null || lon == null) return Optional.empty();
            return Optional.of(new Requester(user.getId(), org.getName(), lat, lon, org.getServiceRadiusKm(),
                    org.isVegOnly(), MatchingService.parseCategories(org.getAcceptedCategories()),
                    MatchingService.parseCsv(org.getExcludedAllergens()), org.getDailyCapacityKg(),
                    usedToday(user)));
        }
        if (user.getLatitude() == null || user.getLongitude() == null) return Optional.empty();
        return Optional.of(new Requester(user.getId(), user.getFullName(), user.getLatitude(), user.getLongitude(),
                RECIPIENT_RADIUS_KM, false, Set.of(), Set.of(), null, null));
    }

    private BigDecimal usedToday(User user) {
        Instant startOfDay = LocalDate.now(TimeZones.APP).atStartOfDay(TimeZones.APP).toInstant();
        return reservations.findCountingTowardCapacity(user.getId(), startOfDay).stream()
                .map((Reservation r) -> FoodMath.estimateKg(r.getDonation(), r.getQuantity()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
