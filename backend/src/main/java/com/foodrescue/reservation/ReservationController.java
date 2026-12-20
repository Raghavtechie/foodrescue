package com.foodrescue.reservation;

import com.foodrescue.common.CurrentUser;
import com.foodrescue.common.PageResponse;
import com.foodrescue.donation.DonationDtos.CancelRequest;
import com.foodrescue.reservation.ReservationDtos.*;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reservations")
public class ReservationController {
    private final ReservationService service;

    public ReservationController(ReservationService service) {
        this.service = service;
    }

    /** Requires an Idempotency-Key header; repeating the same key returns the original reservation. */
    @PostMapping
    public ResponseEntity<ReservationDto> reserve(@Valid @RequestBody ReserveRequest req,
                                                  @RequestHeader(value = "Idempotency-Key", required = false) String key) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.reserve(CurrentUser.requireVerified(), req, key));
    }

    @PostMapping("/{id}/cancel")
    public ReservationDto cancel(@PathVariable UUID id, @Valid @RequestBody(required = false) CancelRequest req) {
        return service.cancel(CurrentUser.require(), id, req == null ? null : req.reason());
    }

    @GetMapping("/mine")
    public PageResponse<ReservationDto> mine(@RequestParam(defaultValue = "false") boolean active,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int size) {
        return service.mine(CurrentUser.require(), active, Math.max(0, page), Math.min(Math.max(1, size), 50));
    }

    @GetMapping("/for-donation/{donationId}")
    public List<ReservationDto> forDonation(@PathVariable UUID donationId) {
        return service.forDonation(CurrentUser.require(), donationId);
    }

    @GetMapping("/{id}/history")
    public List<EventDto> history(@PathVariable UUID id) {
        return service.history(CurrentUser.require(), id);
    }
}
