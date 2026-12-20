package com.foodrescue.donation;

import com.foodrescue.audit.AuditService;
import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.common.Geo;
import com.foodrescue.common.PageResponse;
import com.foodrescue.donation.DonationDtos.*;
import com.foodrescue.matching.MatchingService;
import com.foodrescue.matching.MatchingService.MatchResult;
import com.foodrescue.matching.MatchingService.Requester;
import com.foodrescue.matching.RequesterProfileService;
import com.foodrescue.mission.MissionRepository;
import com.foodrescue.notification.Notification;
import com.foodrescue.notification.NotificationService;
import com.foodrescue.organization.Organization;
import com.foodrescue.organization.OrganizationRepository;
import com.foodrescue.organization.OrganizationType;
import com.foodrescue.organization.VerificationStatus;
import com.foodrescue.reservation.Reservation;
import com.foodrescue.reservation.ReservationLifecycle;
import com.foodrescue.reservation.ReservationRepository;
import com.foodrescue.storage.FileStorageService;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import com.foodrescue.user.UserRepository;
import com.foodrescue.verification.VerificationRecord;
import com.foodrescue.verification.VerificationRecordRepository;
import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class DonationService {
    static final int MAX_IMAGES = 4;
    static final int SEARCH_CANDIDATE_LIMIT = 500;
    static final String IMAGE_URL_PREFIX = "/api/public/files/donation-images/";

    public record SearchCriteria(Double lat, Double lng, Double radiusKm, String city, Donation.Category category,
                                 Donation.Diet diet, BigDecimal minQuantity, Instant deadlineBefore,
                                 Donation.Urgency urgency, String q, String sort, int page, int size) {}

    private final DonationRepository donations;
    private final DonationImageRepository images;
    private final SafetyRecordRepository safetyRecords;
    private final SafetyCheckService safety;
    private final DuplicateDetector duplicates;
    private final MatchingService matching;
    private final RequesterProfileService requesters;
    private final UserRepository users;
    private final OrganizationRepository organizations;
    private final ReservationRepository reservations;
    private final ReservationLifecycle lifecycle;
    private final MissionRepository missions;
    private final FileStorageService storage;
    private final NotificationService notifications;
    private final VerificationRecordRepository verificationRecords;
    private final AuditService audit;

    public DonationService(DonationRepository donations, DonationImageRepository images,
                           SafetyRecordRepository safetyRecords, SafetyCheckService safety, DuplicateDetector duplicates,
                           MatchingService matching, RequesterProfileService requesters, UserRepository users,
                           OrganizationRepository organizations, ReservationRepository reservations,
                           ReservationLifecycle lifecycle, MissionRepository missions, FileStorageService storage,
                           NotificationService notifications, VerificationRecordRepository verificationRecords,
                           AuditService audit) {
        this.donations = donations;
        this.images = images;
        this.safetyRecords = safetyRecords;
        this.safety = safety;
        this.duplicates = duplicates;
        this.matching = matching;
        this.requesters = requesters;
        this.users = users;
        this.organizations = organizations;
        this.reservations = reservations;
        this.lifecycle = lifecycle;
        this.missions = missions;
        this.storage = storage;
        this.notifications = notifications;
        this.verificationRecords = verificationRecords;
        this.audit = audit;
    }

    // ------------------------------------------------------------------ create / edit

    @Transactional
    public CreateResult create(AuthUser me, DonationRequest req) {
        if (!me.role().isDonor()) throw ApiException.forbidden("Only donor accounts can list food.");
        User donor = users.findById(me.id()).orElseThrow(() -> ApiException.notFound("User"));
        Organization org = me.role() == Role.BUSINESS_DONOR ? organizations.findByOwnerId(me.id()).orElse(null) : null;
        Instant now = Instant.now();

        Donation d = new Donation(donor, org, me.role() == Role.INDIVIDUAL_DONOR);
        apply(d, req);

        Optional<UUID> dup = findDuplicate(d, me.id(), null, now);
        if (dup.isPresent() && !req.confirmNotDuplicate()) {
            throw ApiException.conflict("POSSIBLE_DUPLICATE",
                    "You listed something very similar nearby in the last 24 hours. Check your listings, or confirm this is a separate donation.");
        }
        d.setPossibleDuplicateOf(dup.orElse(null));

        SafetyCheckService.Result result = runChecks(d, org, now);
        d.setStatus(result.needsReview() ? Donation.Status.PENDING_REVIEW : Donation.Status.AVAILABLE);
        donations.save(d);
        saveChecks(d.getId(), result);

        audit.record(me.id(), "DONATION_CREATED", "DONATION", d.getId(), "status=" + d.getStatus());
        if (d.getStatus() == Donation.Status.AVAILABLE) announce(d, now);
        else notifyAdmins("Donation awaiting review", d.getTitle() + " (" + d.getCity() + ") needs a safety review.");

        return new CreateResult(toDto(d, me, now, null), warnings(result, dup.isPresent()));
    }

    @Transactional
    public CreateResult update(AuthUser me, UUID id, DonationRequest req) {
        Donation d = ownDonation(me, id);
        if (!d.isEditable()) {
            throw ApiException.conflict("NOT_EDITABLE", "Only active listings with no reservations can be edited.");
        }
        Instant now = Instant.now();
        apply(d, req);
        Optional<UUID> dup = findDuplicate(d, me.id(), d.getId(), now);
        d.setPossibleDuplicateOf(dup.orElse(null));
        Organization org = d.getOrganization();
        SafetyCheckService.Result result = runChecks(d, org, now);
        // Once reviewed, a household listing that is edited goes back to review.
        d.setStatus(result.needsReview() ? Donation.Status.PENDING_REVIEW : Donation.Status.AVAILABLE);
        safetyRecords.deleteByDonationIdAndReviewerIdIsNull(d.getId());
        saveChecks(d.getId(), result);
        audit.record(me.id(), "DONATION_UPDATED", "DONATION", d.getId(), "status=" + d.getStatus());
        return new CreateResult(toDto(d, me, now, null), warnings(result, dup.isPresent()));
    }

    private void apply(Donation d, DonationRequest req) {
        d.setTitle(req.title().trim());
        d.setDescription(blankToNull(req.description()));
        d.setCategory(req.category());
        d.setFoodType(req.foodType());
        d.setDiet(req.diet());
        BigDecimal qty = req.quantity().setScale(2, java.math.RoundingMode.HALF_UP);
        d.setQuantity(qty);
        d.setAvailableQuantity(qty);
        d.setUnit(req.unit());
        d.setEstimatedWeightKg(req.estimatedWeightKg());
        d.setPreparedAt(req.preparedAt());
        d.setBestBefore(req.bestBefore());
        d.setCollectBy(req.collectBy());
        d.setStorage(req.storage());
        d.setAllergens(normalizeAllergens(req.allergens()));
        d.setHygieneAttested(req.hygieneAttested());
        d.setPickupAddress(req.pickupAddress().trim());
        d.setCity(req.city().trim());
        d.setLatitude(req.latitude());
        d.setLongitude(req.longitude());
        d.setPickupInstructions(blankToNull(req.pickupInstructions()));
    }

    static String normalizeAllergens(List<String> list) {
        if (list == null || list.isEmpty()) return null;
        Set<String> set = new TreeSet<>();
        for (String a : list) {
            String v = a.trim().toUpperCase(Locale.ROOT);
            if (!DonationDtos.ALLERGENS.contains(v)) throw ApiException.badRequest("INVALID_ALLERGEN", "Unknown allergen: " + a);
            set.add(v);
        }
        if (set.contains("NONE") && set.size() > 1) {
            throw ApiException.badRequest("INVALID_ALLERGEN", "Choose either 'none' or specific allergens.");
        }
        return String.join(",", set);
    }

    private SafetyCheckService.Result runChecks(Donation d, Organization org, Instant now) {
        SafetyCheckService.Result result = safety.evaluate(new SafetyCheckService.Input(
                d.getCategory(), d.getFoodType(), d.getDiet(), d.getStorage(), d.getQuantity(), d.getUnit(),
                d.getEstimatedWeightKg(), d.getPreparedAt(), d.getBestBefore(), d.getCollectBy(), d.getAllergens(),
                d.isHygieneAttested(), d.isHousehold(), org != null && org.isVerified(),
                org != null && org.getFssaiLicense() != null), now);
        if (result.rejected()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "SAFETY_CHECK_FAILED",
                    "This listing cannot be published: " + String.join(" ", result.failures()));
        }
        return result;
    }

    private void saveChecks(UUID donationId, SafetyCheckService.Result result) {
        result.checks().forEach(c -> safetyRecords.save(new SafetyRecord(donationId, c.code(), c.outcome(), c.message(), null)));
    }

    private static List<String> warnings(SafetyCheckService.Result result, boolean duplicate) {
        List<String> w = new ArrayList<>();
        result.checks().stream().filter(c -> c.outcome() == SafetyRecord.Outcome.WARN || c.outcome() == SafetyRecord.Outcome.REVIEW)
                .forEach(c -> w.add(c.message()));
        if (duplicate) w.add("This looks similar to another listing of yours; an admin may check it.");
        return w;
    }

    private Optional<UUID> findDuplicate(Donation d, UUID donorId, UUID excludeId, Instant now) {
        List<DuplicateDetector.Candidate> recent = donations.findByDonorIdAndCreatedAtAfter(donorId, now.minusSeconds(86_400))
                .stream().map(x -> new DuplicateDetector.Candidate(x.getId(), x.getTitle(), x.getCategory(),
                        x.getLatitude(), x.getLongitude(), x.getStatus(), x.getCreatedAt())).toList();
        return duplicates.findDuplicate(d.getTitle(), d.getCategory(), d.getLatitude(), d.getLongitude(), recent, excludeId, now);
    }

    /** Tells verified NGOs within range whose requirements this listing fits. */
    private void announce(Donation d, Instant now) {
        List<UUID> targets = new ArrayList<>();
        for (Organization org : organizations.findByTypeAndVerificationStatus(OrganizationType.NGO, VerificationStatus.VERIFIED)) {
            if (org.getLatitude() == null || org.getLongitude() == null) continue;
            Requester r = new Requester(org.getOwner().getId(), org.getName(), org.getLatitude(), org.getLongitude(),
                    org.getServiceRadiusKm(), org.isVegOnly(), MatchingService.parseCategories(org.getAcceptedCategories()),
                    MatchingService.parseCsv(org.getExcludedAllergens()), null, null);
            if (matching.score(d, r, now).eligible()) targets.add(org.getOwner().getId());
        }
        notifications.notifyAll(targets, Notification.Type.NEW_DONATION, "New food available nearby",
                d.getTitle() + " · " + d.getAvailableQuantity().stripTrailingZeros().toPlainString() + " "
                        + d.getUnit().name().toLowerCase(Locale.ROOT) + " in " + d.getCity(),
                "/donations/" + d.getId());
    }

    private void notifyAdmins(String title, String body) {
        users.search(Role.ADMIN, com.foodrescue.user.UserStatus.ACTIVE, null, PageRequest.of(0, 50))
                .forEach(a -> notifications.notify(a.getId(), Notification.Type.ACCOUNT, title, body, "/admin/reviews"));
    }

    // ------------------------------------------------------------------ cancel

    @Transactional
    public DonationDto cancel(AuthUser me, UUID id, String reason) {
        Donation d = me.role() == Role.ADMIN
                ? donations.findById(id).orElseThrow(() -> ApiException.notFound("Donation"))
                : ownDonation(me, id);
        if (d.getStatus() != Donation.Status.PENDING_REVIEW && d.getStatus() != Donation.Status.AVAILABLE
                && d.getStatus() != Donation.Status.FULLY_RESERVED) {
            throw ApiException.conflict("NOT_CANCELLABLE", "This donation can no longer be cancelled.");
        }
        String note = "Donation cancelled by " + (me.role() == Role.ADMIN ? "an administrator" : "the donor")
                + (reason == null || reason.isBlank() ? "." : ": " + reason.trim());
        List<Reservation> active = reservations.findByDonationId(id).stream().filter(r -> r.getStatus().isActive()).toList();
        List<UUID> requesterIds = active.stream().map(r -> r.getRequester().getId()).toList();
        for (Reservation r : active) {
            lifecycle.end(r.getId(), Reservation.Status.CANCELLED, me.id(), note, false);
        }
        Donation fresh = donations.findById(id).orElseThrow();
        fresh.setStatus(Donation.Status.CANCELLED);
        fresh.setReviewNotes(note);
        notifications.notifyAll(requesterIds, Notification.Type.CANCELLATION, "Donation cancelled", fresh.getTitle() + ": " + note,
                "/dashboard/reservations");
        audit.record(me.id(), "DONATION_CANCELLED", "DONATION", id, reason);
        return toDto(fresh, me, Instant.now(), null);
    }

    // ------------------------------------------------------------------ admin review

    @Transactional(readOnly = true)
    public PageResponse<DonationDto> pendingReview(AuthUser admin, int page, int size) {
        Instant now = Instant.now();
        return PageResponse.of(donations.findByStatusOrderByCreatedAtAsc(Donation.Status.PENDING_REVIEW,
                PageRequest.of(page, size)), d -> toDto(d, admin, now, null));
    }

    @Transactional
    public DonationDto review(AuthUser admin, UUID id, boolean approve, String notes) {
        Donation d = donations.findById(id).orElseThrow(() -> ApiException.notFound("Donation"));
        if (d.getStatus() != Donation.Status.PENDING_REVIEW) {
            throw ApiException.conflict("NOT_PENDING", "This donation is not waiting for review.");
        }
        Instant now = Instant.now();
        if (approve && !d.getCollectBy().isAfter(now)) {
            throw ApiException.conflict("DEADLINE_PASSED", "The collection deadline has already passed.");
        }
        d.setStatus(approve ? Donation.Status.AVAILABLE : Donation.Status.REJECTED);
        d.setReviewNotes(blankToNull(notes));
        safetyRecords.save(new SafetyRecord(d.getId(), "ADMIN_REVIEW",
                approve ? SafetyRecord.Outcome.PASS : SafetyRecord.Outcome.FAIL,
                (approve ? "Approved by admin review" : "Rejected by admin review") + (notes == null || notes.isBlank() ? "." : ": " + notes.trim()),
                admin.id()));
        verificationRecords.save(new VerificationRecord(VerificationRecord.SubjectType.DONATION, d.getId(),
                approve ? "APPROVED" : "REJECTED", admin.id(), notes));
        audit.record(admin.id(), approve ? "DONATION_APPROVED" : "DONATION_REJECTED", "DONATION", d.getId(), notes);
        notifications.notify(d.getDonor().getId(),
                approve ? Notification.Type.DONATION_APPROVED : Notification.Type.DONATION_REJECTED,
                approve ? "Your donation is live" : "Your donation was not approved",
                d.getTitle() + (notes == null || notes.isBlank() ? "" : ": " + notes.trim()), "/dashboard/donations");
        if (approve) announce(d, now);
        return toDto(d, admin, now, null);
    }

    // ------------------------------------------------------------------ images

    @Transactional
    public DonationDto addImage(AuthUser me, UUID id, MultipartFile file) {
        Donation d = ownDonation(me, id);
        if (images.countByDonationId(id) >= MAX_IMAGES) {
            throw ApiException.badRequest("TOO_MANY_IMAGES", "A donation can have at most " + MAX_IMAGES + " photos.");
        }
        FileStorageService.Stored s = storage.store(FileStorageService.Area.DONATION_IMAGES, file);
        images.save(new DonationImage(id, s.storedName(), s.contentType(), s.size()));
        return toDto(d, me, Instant.now(), null);
    }

    @Transactional
    public DonationDto deleteImage(AuthUser me, UUID id, String storedName) {
        Donation d = ownDonation(me, id);
        DonationImage img = images.findByDonationIdOrderByCreatedAtAsc(id).stream()
                .filter(i -> i.getStoredName().equals(storedName)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Image"));
        images.delete(img);
        storage.delete(FileStorageService.Area.DONATION_IMAGES, img.getStoredName());
        return toDto(d, me, Instant.now(), null);
    }

    // ------------------------------------------------------------------ queries

    @Transactional(readOnly = true)
    public DonationDto get(AuthUser viewer, UUID id) {
        Donation d = donations.findById(id).orElseThrow(() -> ApiException.notFound("Donation"));
        Instant now = Instant.now();
        boolean publicStatus = d.getStatus() == Donation.Status.AVAILABLE || d.getStatus() == Donation.Status.FULLY_RESERVED
                || d.getStatus() == Donation.Status.COMPLETED;
        if (!publicStatus && !canSeeDetails(d, viewer)) throw ApiException.notFound("Donation");
        MatchResult match = viewer == null ? null
                : requesters.forUser(viewer).map(r -> matching.score(d, r, now)).orElse(null);
        return toDto(d, viewer, now, match);
    }

    @Transactional(readOnly = true)
    public PageResponse<DonationDto> mine(AuthUser me, int page, int size) {
        Instant now = Instant.now();
        return PageResponse.of(donations.findByDonorIdOrderByCreatedAtDesc(me.id(), PageRequest.of(page, size)),
                d -> toDto(d, me, now, null));
    }

    @Transactional(readOnly = true)
    public List<SafetyCheckDto> safetyRecords(AuthUser viewer, UUID id) {
        Donation d = donations.findById(id).orElseThrow(() -> ApiException.notFound("Donation"));
        if (!canSeeDetails(d, viewer)) throw ApiException.notFound("Donation");
        return safetyRecords.findByDonationIdOrderByIdAsc(id).stream().map(SafetyCheckDto::of).toList();
    }

    /**
     * Public marketplace search. Only listings that are AVAILABLE, before their deadline and with stock
     * are ever returned, whatever the filters, so expired food never shows as available.
     */
    @Transactional(readOnly = true)
    public PageResponse<DonationDto> search(AuthUser viewer, SearchCriteria c) {
        Instant now = Instant.now();
        double radius = c.radiusKm() == null ? 10 : Math.min(Math.max(c.radiusKm(), 0.5), 100);
        boolean geo = c.lat() != null && c.lng() != null;

        Specification<Donation> spec = (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            p.add(cb.equal(root.get("status"), Donation.Status.AVAILABLE));
            p.add(cb.greaterThan(root.get("collectBy"), now));
            p.add(cb.greaterThan(root.get("availableQuantity"), BigDecimal.ZERO));
            if (c.category() != null) p.add(cb.equal(root.get("category"), c.category()));
            if (c.diet() != null) p.add(cb.equal(root.get("diet"), c.diet()));
            if (c.minQuantity() != null) p.add(cb.greaterThanOrEqualTo(root.get("availableQuantity"), c.minQuantity()));
            if (c.deadlineBefore() != null) p.add(cb.lessThanOrEqualTo(root.get("collectBy"), c.deadlineBefore()));
            if (c.city() != null && !c.city().isBlank()) {
                p.add(cb.equal(cb.lower(root.get("city")), c.city().trim().toLowerCase(Locale.ROOT)));
            }
            if (c.q() != null && !c.q().isBlank()) {
                String like = "%" + c.q().trim().toLowerCase(Locale.ROOT).replace("%", "").replace("_", "") + "%";
                p.add(cb.or(cb.like(cb.lower(root.get("title")), like), cb.like(cb.lower(root.get("description")), like)));
            }
            if (geo) {
                p.add(cb.between(root.get("latitude"), c.lat() - Geo.latDelta(radius), c.lat() + Geo.latDelta(radius)));
                p.add(cb.between(root.get("longitude"), c.lng() - Geo.lonDelta(radius, c.lat()), c.lng() + Geo.lonDelta(radius, c.lat())));
            }
            return cb.and(p.toArray(Predicate[]::new));
        };

        List<Donation> candidates = donations.findAll(spec,
                PageRequest.of(0, SEARCH_CANDIDATE_LIMIT, Sort.by("collectBy").ascending())).getContent();
        Optional<Requester> requester = viewer == null ? Optional.empty() : requesters.forUser(viewer);

        record Row(Donation d, Double distance, MatchResult match) {}
        List<Row> rows = new ArrayList<>();
        for (Donation d : candidates) {
            Double dist = geo ? Geo.distanceKmOrNull(c.lat(), c.lng(), d.getLatitude(), d.getLongitude()) : null;
            if (dist != null && dist > radius) continue;
            if (c.urgency() != null && d.urgency(now) != c.urgency()) continue;
            MatchResult m = requester.map(r -> matching.score(d, r, now)).orElse(null);
            rows.add(new Row(d, dist, m));
        }
        String sort = c.sort() == null ? (geo ? "distance" : "deadline") : c.sort();
        Comparator<Row> cmp = switch (sort) {
            case "distance" -> Comparator.comparing(Row::distance, Comparator.nullsLast(Comparator.naturalOrder()));
            case "newest" -> Comparator.comparing((Row r) -> r.d().getCreatedAt()).reversed();
            case "match" -> Comparator.comparing((Row r) -> r.match() == null ? -1 : (r.match().eligible() ? r.match().score() : 0)).reversed()
                    .thenComparing(r -> r.d().getCollectBy());
            default -> Comparator.comparing((Row r) -> r.d().getCollectBy());
        };
        rows.sort(cmp);

        int size = Math.min(Math.max(c.size(), 1), 50);
        int page = Math.max(c.page(), 0);
        int from = Math.min(page * size, rows.size());
        int to = Math.min(from + size, rows.size());
        Map<UUID, List<String>> imageMap = imageUrls(rows.subList(from, to).stream().map(r -> r.d().getId()).toList());
        List<DonationDto> items = rows.subList(from, to).stream()
                .map(r -> toDto(r.d(), viewer, now, r.match(), r.distance(), imageMap)).toList();
        int totalPages = (int) Math.ceil(rows.size() / (double) size);
        return new PageResponse<>(items, page, size, rows.size(), totalPages);
    }

    // ------------------------------------------------------------------ mapping and access

    Donation ownDonation(AuthUser me, UUID id) {
        Donation d = donations.findById(id).orElseThrow(() -> ApiException.notFound("Donation"));
        if (!d.getDonor().getId().equals(me.id())) throw ApiException.notFound("Donation");
        return d;
    }

    /** Owner, admin, or someone with a reservation or mission for it may see the exact address. */
    boolean canSeeDetails(Donation d, AuthUser viewer) {
        if (viewer == null) return false;
        if (viewer.role() == Role.ADMIN || d.getDonor().getId().equals(viewer.id())) return true;
        if (reservations.existsByDonationIdAndRequesterIdAndStatusIn(d.getId(), viewer.id(),
                EnumSet.of(Reservation.Status.HELD, Reservation.Status.CONFIRMED, Reservation.Status.COMPLETED))) return true;
        return viewer.role() == Role.VOLUNTEER && missions.existsByReservationDonationIdAndVolunteerId(d.getId(), viewer.id());
    }

    private Map<UUID, List<String>> imageUrls(Collection<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        return images.findByDonationIdIn(ids).stream().collect(Collectors.groupingBy(DonationImage::getDonationId,
                Collectors.mapping(i -> IMAGE_URL_PREFIX + i.getStoredName(), Collectors.toList())));
    }

    public DonationDto toDto(Donation d, AuthUser viewer, Instant now, MatchResult match) {
        return toDto(d, viewer, now, match, null, imageUrls(List.of(d.getId())));
    }

    DonationDto toDto(Donation d, AuthUser viewer, Instant now, MatchResult match, Double distanceKm,
                      Map<UUID, List<String>> imageMap) {
        boolean details = canSeeDetails(d, viewer);
        boolean owner = viewer != null && d.getDonor().getId().equals(viewer.id());
        Organization org = d.getOrganization();
        String donorName = org != null ? org.getName() : firstName(d.getDonor().getFullName()) + " (household donor)";
        boolean donorVerified = org != null && org.isVerified();
        List<String> allergens = d.getAllergens() == null ? List.of() : List.of(d.getAllergens().split(","));
        boolean canReserve = viewer != null && (viewer.role() == Role.NGO || viewer.role() == Role.RECIPIENT)
                && d.isReservable(now) && (match == null || match.eligible());
        List<SafetyCheckDto> checks = details
                ? safetyRecords.findByDonationIdOrderByIdAsc(d.getId()).stream().map(SafetyCheckDto::of).toList()
                : null;
        Double dist = distanceKm != null ? Double.valueOf(Math.round(distanceKm * 10) / 10.0)
                : match != null ? match.distanceKm() : null;
        return new DonationDto(
                d.getId(), d.getTitle(), d.getDescription(), d.getCategory().name(), d.getFoodType().name(), d.getDiet().name(),
                d.getQuantity(), d.getAvailableQuantity(), d.getUnit().name(), d.getEstimatedWeightKg(),
                d.getPreparedAt(), d.getBestBefore(), d.getCollectBy(), d.getStorage().name(), allergens, d.isHygieneAttested(),
                d.getCity(),
                details ? d.getLatitude() : Geo.approximate(d.getLatitude()),
                details ? d.getLongitude() : Geo.approximate(d.getLongitude()),
                !details,
                details ? d.getPickupAddress() : null,
                details ? d.getPickupInstructions() : null,
                details ? Geo.osmDirectionsUrl(d.getLatitude(), d.getLongitude()) : null,
                d.isHousehold(), d.getStatus().name(), d.urgency(now).name(), donorName, donorVerified,
                owner || (viewer != null && viewer.role() == Role.ADMIN) ? d.getDonor().getId() : null,
                imageMap.getOrDefault(d.getId(), List.of()), d.getCreatedAt(), dist,
                details ? d.getReviewNotes() : null,
                owner || (viewer != null && viewer.role() == Role.ADMIN) ? d.getPossibleDuplicateOf() : null,
                checks, match, owner && d.isEditable(), canReserve);
    }

    private static String firstName(String full) {
        if (full == null || full.isBlank()) return "A neighbour";
        return full.trim().split("\\s+")[0];
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
