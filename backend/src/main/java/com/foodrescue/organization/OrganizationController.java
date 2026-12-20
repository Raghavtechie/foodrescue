package com.foodrescue.organization;

import com.foodrescue.audit.AuditService;
import com.foodrescue.auth.AuthUser;
import com.foodrescue.common.ApiException;
import com.foodrescue.common.CurrentUser;
import com.foodrescue.common.Geo;
import com.foodrescue.donation.Donation;
import com.foodrescue.matching.MatchingService;
import com.foodrescue.storage.FileStorageService;
import com.foodrescue.user.Role;
import com.foodrescue.verification.VerificationDocument;
import com.foodrescue.verification.VerificationDocumentRepository;
import com.foodrescue.verification.VerificationRecord;
import com.foodrescue.verification.VerificationRecordRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class OrganizationController {
    static final Set<String> DOC_TYPES = Set.of("REGISTRATION_CERTIFICATE", "FSSAI_LICENCE", "TAX_EXEMPTION_80G",
            "ID_PROOF", "ADDRESS_PROOF", "OTHER");

    private final OrganizationRepository organizations;
    private final VerificationDocumentRepository documents;
    private final VerificationRecordRepository records;
    private final FileStorageService storage;
    private final AuditService audit;

    public OrganizationController(OrganizationRepository organizations, VerificationDocumentRepository documents,
                                  VerificationRecordRepository records, FileStorageService storage, AuditService audit) {
        this.organizations = organizations;
        this.documents = documents;
        this.records = records;
        this.storage = storage;
        this.audit = audit;
    }

    public record OrganizationDto(UUID id, String type, String name, String registrationNumber, String fssaiLicense,
                                  String address, String city, Double latitude, Double longitude, String description,
                                  String phone, BigDecimal dailyCapacityKg, int serviceRadiusKm, boolean vegOnly,
                                  List<String> acceptedCategories, List<String> excludedAllergens,
                                  Integer beneficiariesServed, String verificationStatus, Instant createdAt) {
        public static OrganizationDto of(Organization o) {
            return new OrganizationDto(o.getId(), o.getType().name(), o.getName(), o.getRegistrationNumber(),
                    o.getFssaiLicense(), o.getAddress(), o.getCity(), o.getLatitude(), o.getLongitude(), o.getDescription(),
                    o.getPhone(), o.getDailyCapacityKg(), o.getServiceRadiusKm(), o.isVegOnly(),
                    MatchingService.parseCsv(o.getAcceptedCategories()).stream().sorted().toList(),
                    MatchingService.parseCsv(o.getExcludedAllergens()).stream().sorted().toList(),
                    o.getBeneficiariesServed(), o.getVerificationStatus().name(), o.getCreatedAt());
        }
    }

    public record OrganizationUpdate(
            @NotBlank @Size(min = 2, max = 160) String name,
            @Size(max = 60) String registrationNumber,
            @Pattern(regexp = "^$|^[0-9]{14}$", message = "An FSSAI number has 14 digits") String fssaiLicense,
            @Size(max = 300) String address,
            @Size(max = 80) String city,
            @DecimalMin("-90") @DecimalMax("90") Double latitude,
            @DecimalMin("-180") @DecimalMax("180") Double longitude,
            @Size(max = 1000) String description,
            @Pattern(regexp = "^$|^\\+?[0-9 ]{7,20}$", message = "Enter a valid phone number") String phone,
            @DecimalMin("0") @DecimalMax("100000") BigDecimal dailyCapacityKg,
            @Min(1) @Max(200) Integer serviceRadiusKm,
            boolean vegOnly,
            List<Donation.Category> acceptedCategories,
            @Size(max = 11) List<@Pattern(regexp = "^[A-Z_]{2,20}$") String> excludedAllergens,
            @Min(0) @Max(10_000_000) Integer beneficiariesServed) {}

    public record DocumentDto(UUID id, String docType, String originalName, String contentType, long sizeBytes, Instant uploadedAt) {
        static DocumentDto of(VerificationDocument d) {
            return new DocumentDto(d.getId(), d.getDocType(), d.getOriginalName(), d.getContentType(), d.getSizeBytes(), d.getUploadedAt());
        }
    }

    public record PublicNgo(UUID id, String name, String city, Double latitude, Double longitude, String description,
                            boolean vegOnly, Double distanceKm) {}

    @GetMapping("/api/organizations/mine")
    @Transactional(readOnly = true)
    public OrganizationDto mine() {
        return OrganizationDto.of(myOrg(CurrentUser.require()));
    }

    @PutMapping("/api/organizations/mine")
    @Transactional
    public OrganizationDto update(@Valid @RequestBody OrganizationUpdate req) {
        AuthUser me = CurrentUser.require();
        Organization o = myOrg(me);
        boolean identityChanged = !req.name().trim().equals(o.getName())
                || !eq(blank(req.registrationNumber()), o.getRegistrationNumber())
                || !eq(blank(req.fssaiLicense()), o.getFssaiLicense());
        o.setName(req.name().trim());
        o.setRegistrationNumber(blank(req.registrationNumber()));
        o.setFssaiLicense(blank(req.fssaiLicense()));
        o.setAddress(blank(req.address()));
        o.setCity(blank(req.city()));
        o.setLatitude(req.latitude());
        o.setLongitude(req.longitude());
        o.setDescription(blank(req.description()));
        o.setPhone(blank(req.phone()));
        o.setDailyCapacityKg(req.dailyCapacityKg());
        if (req.serviceRadiusKm() != null) o.setServiceRadiusKm(req.serviceRadiusKm());
        o.setVegOnly(req.vegOnly());
        o.setAcceptedCategories(req.acceptedCategories() == null || req.acceptedCategories().isEmpty() ? null
                : String.join(",", req.acceptedCategories().stream().map(Enum::name).distinct().sorted().toList()));
        if (req.excludedAllergens() != null) {
            for (String a : req.excludedAllergens()) {
                if (!com.foodrescue.donation.DonationDtos.ALLERGENS.contains(a) || a.equals("NONE")) {
                    throw ApiException.badRequest("INVALID_ALLERGEN", "Unknown allergen: " + a);
                }
            }
        }
        o.setExcludedAllergens(req.excludedAllergens() == null || req.excludedAllergens().isEmpty() ? null
                : String.join(",", req.excludedAllergens().stream().distinct().sorted().toList()));
        o.setBeneficiariesServed(req.beneficiariesServed());
        // Changing legal identity after verification requires a fresh review.
        if (identityChanged && o.getVerificationStatus() == VerificationStatus.VERIFIED) {
            o.setVerificationStatus(VerificationStatus.PENDING);
            records.save(new VerificationRecord(VerificationRecord.SubjectType.ORGANIZATION, o.getId(), "PENDING", me.id(),
                    "Legal details changed; re-verification required."));
        }
        audit.record(me.id(), "ORGANIZATION_UPDATED", "ORGANIZATION", o.getId(), identityChanged ? "identity changed" : null);
        return OrganizationDto.of(o);
    }

    @GetMapping("/api/verification/documents")
    @Transactional(readOnly = true)
    public List<DocumentDto> myDocuments() {
        return documents.findByOwnerIdOrderByUploadedAtDesc(CurrentUser.require().id()).stream().map(DocumentDto::of).toList();
    }

    /** NGOs, businesses and volunteers upload proof for verification. */
    @PostMapping(value = "/api/verification/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public DocumentDto upload(@RequestParam("file") MultipartFile file, @RequestParam("docType") String docType) {
        AuthUser me = CurrentUser.requireVerified();
        if (!me.role().isOrganization() && me.role() != Role.VOLUNTEER) {
            throw ApiException.forbidden("Only organizations and volunteers submit verification documents.");
        }
        String type = docType.trim().toUpperCase(Locale.ROOT);
        if (!DOC_TYPES.contains(type)) throw ApiException.badRequest("INVALID_DOC_TYPE", "Unknown document type.");
        if (documents.countByOwnerId(me.id()) >= 10) throw ApiException.badRequest("TOO_MANY_DOCUMENTS", "You can upload at most 10 documents.");
        FileStorageService.Stored s = storage.store(FileStorageService.Area.DOCUMENTS, file);
        UUID orgId = organizations.findByOwnerId(me.id()).map(Organization::getId).orElse(null);
        String original = file.getOriginalFilename() == null ? "document" : file.getOriginalFilename().replaceAll("[^\\w.\\- ]", "_");
        VerificationDocument doc = documents.save(new VerificationDocument(me.id(), orgId, type,
                original.substring(0, Math.min(200, original.length())), s.storedName(), s.contentType(), s.size()));
        audit.record(me.id(), "VERIFICATION_DOCUMENT_UPLOADED", "DOCUMENT", doc.getId(), type);
        return DocumentDto.of(doc);
    }

    /** Owner or admin only. Served as an attachment so it never renders inside the app origin. */
    @GetMapping("/api/verification/documents/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Resource> download(@PathVariable UUID id) {
        AuthUser me = CurrentUser.require();
        VerificationDocument d = documents.findById(id)
                .filter(x -> x.getOwnerId().equals(me.id()) || me.role() == Role.ADMIN)
                .orElseThrow(() -> ApiException.notFound("Document"));
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(d.getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + d.getStoredName() + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .body(storage.load(FileStorageService.Area.DOCUMENTS, d.getStoredName()));
    }

    /** Verified NGOs for the public map. Organization addresses are public information; shown approximately anyway. */
    @GetMapping("/api/public/ngos")
    @Transactional(readOnly = true)
    public List<PublicNgo> ngos(@RequestParam(required = false) Double lat, @RequestParam(required = false) Double lng,
                                @RequestParam(defaultValue = "25") double radiusKm) {
        return organizations.findByTypeAndVerificationStatus(OrganizationType.NGO, VerificationStatus.VERIFIED).stream()
                .filter(o -> o.getLatitude() != null && o.getLongitude() != null)
                .map(o -> new PublicNgo(o.getId(), o.getName(), o.getCity(), Geo.approximate(o.getLatitude()),
                        Geo.approximate(o.getLongitude()), o.getDescription(), o.isVegOnly(),
                        lat == null || lng == null ? null
                                : Math.round(Geo.distanceKm(lat, lng, o.getLatitude(), o.getLongitude()) * 10) / 10.0))
                .filter(n -> n.distanceKm() == null || n.distanceKm() <= Math.min(radiusKm, 200))
                .sorted(java.util.Comparator.comparing(PublicNgo::distanceKm, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
                .limit(200)
                .toList();
    }

    private Organization myOrg(AuthUser me) {
        return organizations.findByOwnerId(me.id()).orElseThrow(() -> ApiException.notFound("Organization"));
    }

    private static String blank(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static boolean eq(String a, String b) {
        return a == null ? b == null : a.equals(b);
    }
}
