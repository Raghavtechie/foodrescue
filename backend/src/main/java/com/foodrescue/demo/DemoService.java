package com.foodrescue.demo;

import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.config.AppProperties;
import com.foodrescue.donation.Donation;
import com.foodrescue.donation.DonationDtos.DonationRequest;
import com.foodrescue.donation.DonationRepository;
import com.foodrescue.donation.DonationService;
import com.foodrescue.organization.Organization;
import com.foodrescue.organization.OrganizationRepository;
import com.foodrescue.organization.OrganizationType;
import com.foodrescue.organization.VerificationStatus;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import com.foodrescue.user.UserRepository;
import com.foodrescue.user.UserStatus;
import com.foodrescue.volunteer.VolunteerProfile;
import com.foodrescue.volunteer.VolunteerProfileRepository;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Public portfolio demo (only when app.demo.enabled / DEMO_MODE=true).
 *
 * <ul>
 *   <li>Creates shared sample accounts, one per role, under the reserved {@code .invalid} domain so no
 *       email can ever reach a real person. Their passwords are random and never shown: visitors enter
 *       them with the one-click demo login instead.</li>
 *   <li>Keeps a few sample listings live: sample food expires within hours, so each one is re-posted
 *       through the normal {@link DonationService} (same validation and safety checks) when no live copy is left.</li>
 * </ul>
 * All of this is sample data, and the web app shows a "demo" banner on every page while the mode is on.
 */
@Service
@Order(100) // after BootstrapAdmin, so a real ADMIN_EMAIL admin is still created
public class DemoService implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DemoService.class);
    public static final String EMAIL_DOMAIN = "demo.foodrescue.invalid";

    /** The roles a visitor can try. */
    public enum DemoRole { BUSINESS_DONOR, INDIVIDUAL_DONOR, NGO, VOLUNTEER, RECIPIENT, ADMIN }

    private record Account(DemoRole key, String email, String fullName, Role role, String orgName,
                           String address, double lat, double lng) {}

    private static final List<Account> ACCOUNTS = List.of(
            new Account(DemoRole.BUSINESS_DONOR, "restaurant@" + EMAIL_DOMAIN, "Asha Rao", Role.BUSINESS_DONOR,
                    "Annapoorna Kitchen (demo)", "14 MG Road, Bengaluru", 12.9716, 77.5946),
            new Account(DemoRole.INDIVIDUAL_DONOR, "home@" + EMAIL_DOMAIN, "Kavya Nair", Role.INDIVIDUAL_DONOR,
                    null, "HSR Layout, Bengaluru", 12.9116, 77.6474),
            new Account(DemoRole.NGO, "ngo@" + EMAIL_DOMAIN, "Ravi Kumar", Role.NGO,
                    "Seva Food Bank (demo)", "22 Brigade Road, Bengaluru", 12.9700, 77.6070),
            new Account(DemoRole.VOLUNTEER, "volunteer@" + EMAIL_DOMAIN, "Meera Iyer", Role.VOLUNTEER,
                    null, "Shivajinagar, Bengaluru", 12.9857, 77.6057),
            new Account(DemoRole.RECIPIENT, "recipient@" + EMAIL_DOMAIN, "Arjun Das", Role.RECIPIENT,
                    null, "Jayanagar, Bengaluru", 12.9250, 77.5938),
            new Account(DemoRole.ADMIN, "admin@" + EMAIL_DOMAIN, "Demo Administrator", Role.ADMIN,
                    null, "Bengaluru", 12.9716, 77.5946));

    /** A sample listing. Times are minutes relative to "now" when it is posted. */
    private record Sample(DemoRole donor, String title, String description, Donation.Category category,
                          Donation.FoodType foodType, Donation.Diet diet, int quantity, Donation.Unit unit,
                          double weightKg, Donation.Storage storage, List<String> allergens,
                          int preparedMin, Integer bestBeforeMin, int collectByMin,
                          String address, double lat, double lng) {}

    private static final List<Sample> SAMPLES = List.of(
            new Sample(DemoRole.BUSINESS_DONOR, "Veg biryani and raita", "Cooked at lunch, packed in sealed trays.",
                    Donation.Category.PREPARED_MEALS, Donation.FoodType.PREPARED, Donation.Diet.VEG, 40, Donation.Unit.SERVINGS,
                    14, Donation.Storage.ROOM_TEMPERATURE, List.of("MILK"), -30, null, 180,
                    "14 MG Road, Bengaluru", 12.9716, 77.5946),
            new Sample(DemoRole.BUSINESS_DONOR, "Chapati and dal", "Dinner surplus, kept refrigerated.",
                    Donation.Category.PREPARED_MEALS, Donation.FoodType.PREPARED, Donation.Diet.VEG, 25, Donation.Unit.SERVINGS,
                    8, Donation.Storage.REFRIGERATED, List.of("GLUTEN"), -60, null, 600,
                    "5th Block, Koramangala, Bengaluru", 12.9352, 77.6245),
            new Sample(DemoRole.BUSINESS_DONOR, "Bananas and apples", "Fresh fruit, slightly bruised.",
                    Donation.Category.FRUITS, Donation.FoodType.RAW_PRODUCE, Donation.Diet.VEGAN, 12, Donation.Unit.KG,
                    12, Donation.Storage.ROOM_TEMPERATURE, List.of("NONE"), -180, null, 1200,
                    "100 Feet Road, Indiranagar, Bengaluru", 12.9784, 77.6408),
            new Sample(DemoRole.BUSINESS_DONOR, "Packaged bread loaves", "Sealed loaves from today's bake.",
                    Donation.Category.BAKERY, Donation.FoodType.PACKAGED, Donation.Diet.VEG, 30, Donation.Unit.PACKETS,
                    12, Donation.Storage.ROOM_TEMPERATURE, List.of("GLUTEN"), -360, 2 * 24 * 60 + 600, 1200,
                    "Marathahalli, Bengaluru", 12.9592, 77.6974),
            new Sample(DemoRole.INDIVIDUAL_DONOR, "Home-cooked rajma chawal", "Made for a family function, extra portions.",
                    Donation.Category.PREPARED_MEALS, Donation.FoodType.PREPARED, Donation.Diet.VEG, 8, Donation.Unit.SERVINGS,
                    3, Donation.Storage.REFRIGERATED, List.of("NONE"), -45, null, 480,
                    "HSR Layout, Bengaluru", 12.9116, 77.6474));

    private static final Set<Donation.Status> LIVE = Set.of(Donation.Status.AVAILABLE, Donation.Status.PENDING_REVIEW);

    private final AppProperties props;
    private final UserRepository users;
    private final OrganizationRepository organizations;
    private final VolunteerProfileRepository volunteers;
    private final DonationRepository donations;
    private final DonationService donationService;
    private final PasswordEncoder encoder;
    private final TransactionTemplate tx;
    private final Map<DemoRole, UUID> ids = new ConcurrentHashMap<>();

    public DemoService(AppProperties props, UserRepository users, OrganizationRepository organizations,
                       VolunteerProfileRepository volunteers, DonationRepository donations,
                       DonationService donationService, PasswordEncoder encoder, TransactionTemplate tx) {
        this.props = props;
        this.users = users;
        this.organizations = organizations;
        this.volunteers = volunteers;
        this.donations = donations;
        this.donationService = donationService;
        this.encoder = encoder;
        this.tx = tx;
    }

    public boolean enabled() { return props.demoEnabled(); }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled()) return;
        log.warn("DEMO MODE is on: shared sample accounts with one-click login. Never use this on a real deployment.");
        tx.executeWithoutResult(s -> ACCOUNTS.forEach(this::ensureAccount));
        refreshListings();
    }

    /** The user id behind a demo role, for the one-click login. */
    public UUID accountFor(DemoRole role) {
        if (!enabled()) throw ApiException.notFound("Demo");
        UUID id = ids.get(role);
        if (id == null) throw ApiException.notFound("Demo account");
        return id;
    }

    public boolean isDemoAccount(UUID userId) {
        return enabled() && ids.containsValue(userId);
    }

    public boolean isDemoAdmin(UUID userId) {
        return enabled() && userId.equals(ids.get(DemoRole.ADMIN));
    }

    private void ensureAccount(Account a) {
        User user = users.findByEmailIgnoreCase(a.email()).orElseGet(() ->
                // Random password nobody knows: the account is entered only through the demo login.
                users.save(new User(a.email(), encoder.encode(UUID.randomUUID() + "-" + UUID.randomUUID()), a.fullName(), a.role())));
        user.setEmailVerified(true);
        user.setStatus(UserStatus.ACTIVE);
        user.setCity("Bengaluru");
        user.setLatitude(a.lat());
        user.setLongitude(a.lng());
        user.setPhone("+91 90000 00000");

        if (a.role().isOrganization()) {
            OrganizationType type = a.role() == Role.NGO ? OrganizationType.NGO : OrganizationType.BUSINESS;
            Organization org = organizations.findByOwnerId(user.getId())
                    .orElseGet(() -> organizations.save(new Organization(user, type, a.orgName())));
            org.setName(a.orgName());
            org.setAddress(a.address());
            org.setCity("Bengaluru");
            org.setLatitude(a.lat());
            org.setLongitude(a.lng());
            org.setVerificationStatus(VerificationStatus.VERIFIED);
            if (type == OrganizationType.NGO) {
                org.setRegistrationNumber("DEMO-NGO-001");
                org.setDailyCapacityKg(new BigDecimal("150"));
                org.setServiceRadiusKm(25);
            }
        }
        if (a.role() == Role.VOLUNTEER) {
            VolunteerProfile v = volunteers.findById(user.getId()).orElseGet(() -> volunteers.save(new VolunteerProfile(user)));
            v.setVehicleType(VolunteerProfile.VehicleType.TWO_WHEELER);
            v.setServiceRadiusKm(20);
            v.setAcceptingMissions(true);
            v.setVerificationStatus(VerificationStatus.VERIFIED);
        }
        ids.put(a.key(), user.getId());
    }

    /**
     * Re-posts any sample listing that has no live copy with at least 75 minutes left. Runs hourly (and at startup),
     * so a live copy always remains until the next run while the free serverless database can sleep in between.
     */
    @Scheduled(initialDelayString = "PT1H", fixedDelayString = "PT1H")
    public void refreshListings() {
        if (!enabled() || ids.isEmpty()) return;
        Instant now = Instant.now();
        for (Sample s : SAMPLES) {
            UUID donorId = ids.get(s.donor());
            if (donations.existsByDonorIdAndTitleAndStatusInAndCollectByAfter(
                    donorId, s.title(), LIVE, now.plus(Duration.ofMinutes(75)))) continue;
            try {
                post(s, donorId, now);
            } catch (RuntimeException e) {
                log.warn("Demo listing '{}' was not posted: {}", s.title(), e.getMessage());
            }
        }
    }

    private void post(Sample s, UUID donorId, Instant now) {
        Account account = ACCOUNTS.stream().filter(a -> a.key() == s.donor()).findFirst().orElseThrow();
        AuthUser donor = new AuthUser(donorId, account.email(), account.role(), true);
        var req = new DonationRequest(s.title(), s.description(), s.category(), s.foodType(), s.diet(),
                BigDecimal.valueOf(s.quantity()), s.unit(), BigDecimal.valueOf(s.weightKg()),
                now.plus(Duration.ofMinutes(s.preparedMin())),
                Optional.ofNullable(s.bestBeforeMin()).map(m -> now.plus(Duration.ofMinutes(m))).orElse(null),
                now.plus(Duration.ofMinutes(s.collectByMin())), s.storage(), s.allergens(), true,
                s.address(), "Bengaluru", s.lat(), s.lng(), "Sample listing: ask at the front counter.", true);
        var created = donationService.create(donor, req).donation();
        // Household food always goes to human review. In the demo the sample admin approves it, so visitors
        // can see the full path; the review step itself is shown on the admin's review screen.
        if (Donation.Status.PENDING_REVIEW.name().equals(created.status())) {
            UUID adminId = ids.get(DemoRole.ADMIN);
            donationService.review(new AuthUser(adminId, "admin@" + EMAIL_DOMAIN, Role.ADMIN, true),
                    created.id(), true, "Demo: sample listing approved automatically.");
        }
        log.info("Demo listing posted: {}", s.title());
    }

    /** Map for the public config endpoint: role key to display name. */
    public static Map<DemoRole, String> roles() {
        Map<DemoRole, String> m = new EnumMap<>(DemoRole.class);
        ACCOUNTS.forEach(a -> m.put(a.key(), a.orgName() != null ? a.orgName() : a.fullName()));
        return m;
    }
}
