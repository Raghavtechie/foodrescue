package com.foodrescue.donation;

import com.foodrescue.common.CurrentUser;
import com.foodrescue.common.PageResponse;
import com.foodrescue.donation.DonationDtos.*;
import com.foodrescue.storage.FileStorageService;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class DonationController {
    private final DonationService service;
    private final FileStorageService storage;

    public DonationController(DonationService service, FileStorageService storage) {
        this.service = service;
        this.storage = storage;
    }

    // ---------------------------------------------------------------- public

    @GetMapping("/api/public/donations")
    public PageResponse<DonationDto> search(
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng,
            @RequestParam(required = false) Double radiusKm,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) Donation.Category category,
            @RequestParam(required = false) Donation.Diet diet,
            @RequestParam(required = false) BigDecimal minQuantity,
            @RequestParam(required = false) Integer withinHours,
            @RequestParam(required = false) Donation.Urgency urgency,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        Instant deadlineBefore = withinHours == null ? null : Instant.now().plus(Duration.ofHours(Math.max(1, withinHours)));
        return service.search(CurrentUser.find().orElse(null), new DonationService.SearchCriteria(
                lat, lng, radiusKm, city, category, diet, minQuantity, deadlineBefore, urgency,
                q == null ? null : q.substring(0, Math.min(q.length(), 80)), sort, page, size));
    }

    @GetMapping("/api/public/donations/{id}")
    public DonationDto get(@PathVariable UUID id) {
        return service.get(CurrentUser.find().orElse(null), id);
    }

    @GetMapping("/api/public/files/donation-images/{name}")
    public ResponseEntity<Resource> image(@PathVariable String name) {
        Resource r = storage.load(FileStorageService.Area.DONATION_IMAGES, name);
        return ResponseEntity.ok()
                .contentType(MediaTypeFactory.getMediaType(name).orElse(MediaType.APPLICATION_OCTET_STREAM))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(7)).cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .body(r);
    }

    // ---------------------------------------------------------------- donor

    @PostMapping("/api/donations")
    public ResponseEntity<CreateResult> create(@Valid @RequestBody DonationRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(CurrentUser.requireVerified(), req));
    }

    @PutMapping("/api/donations/{id}")
    public CreateResult update(@PathVariable UUID id, @Valid @RequestBody DonationRequest req) {
        return service.update(CurrentUser.requireVerified(), id, req);
    }

    @PostMapping("/api/donations/{id}/cancel")
    public DonationDto cancel(@PathVariable UUID id, @Valid @RequestBody(required = false) CancelRequest req) {
        return service.cancel(CurrentUser.require(), id, req == null ? null : req.reason());
    }

    @GetMapping("/api/donations/mine")
    public PageResponse<DonationDto> mine(@RequestParam(defaultValue = "0") int page,
                                          @RequestParam(defaultValue = "20") int size) {
        return service.mine(CurrentUser.require(), Math.max(0, page), Math.min(Math.max(1, size), 50));
    }

    @PostMapping(value = "/api/donations/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public DonationDto addImage(@PathVariable UUID id, @RequestParam("file") MultipartFile file) {
        return service.addImage(CurrentUser.requireVerified(), id, file);
    }

    @DeleteMapping("/api/donations/{id}/images/{name}")
    public DonationDto deleteImage(@PathVariable UUID id, @PathVariable String name) {
        return service.deleteImage(CurrentUser.require(), id, name);
    }

    @GetMapping("/api/donations/{id}/safety")
    public List<SafetyCheckDto> safety(@PathVariable UUID id) {
        return service.safetyRecords(CurrentUser.require(), id);
    }

    // ---------------------------------------------------------------- admin

    @GetMapping("/api/admin/donations/pending")
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<DonationDto> pending(@RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int size) {
        return service.pendingReview(CurrentUser.require(), Math.max(0, page), Math.min(Math.max(1, size), 50));
    }

    @PostMapping("/api/admin/donations/{id}/review")
    @PreAuthorize("hasRole('ADMIN')")
    public DonationDto review(@PathVariable UUID id, @Valid @RequestBody ReviewRequest req) {
        return service.review(CurrentUser.require(), id, req.approve(), req.notes());
    }
}
