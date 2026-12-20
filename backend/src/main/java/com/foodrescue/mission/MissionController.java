package com.foodrescue.mission;

import com.foodrescue.common.CurrentUser;
import com.foodrescue.common.PageResponse;
import com.foodrescue.mission.MissionDtos.*;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
public class MissionController {
    private final MissionService service;

    public MissionController(MissionService service) {
        this.service = service;
    }

    @PostMapping("/api/missions")
    public ResponseEntity<MissionDto> create(@Valid @RequestBody CreateMissionRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(CurrentUser.requireVerified(), req));
    }

    @GetMapping("/api/missions/mine")
    public PageResponse<MissionDto> mine(@RequestParam(defaultValue = "false") boolean active,
                                         @RequestParam(defaultValue = "0") int page,
                                         @RequestParam(defaultValue = "20") int size) {
        return service.mine(CurrentUser.require(), active, Math.max(0, page), Math.min(Math.max(1, size), 50));
    }

    @GetMapping("/api/missions/opportunities")
    public List<MissionDto> opportunities() {
        return service.opportunities(CurrentUser.require());
    }

    @GetMapping("/api/missions/{id}")
    public MissionDto get(@PathVariable UUID id) {
        return service.get(CurrentUser.require(), id);
    }

    @PostMapping("/api/missions/{id}/assign")
    public MissionDto assign(@PathVariable UUID id, @Valid @RequestBody AssignRequest req) {
        return service.assign(CurrentUser.requireVerified(), id, req.volunteerId());
    }

    @GetMapping("/api/missions/{id}/volunteer-suggestions")
    public List<VolunteerSuggestion> suggestions(@PathVariable UUID id) {
        return service.suggestions(CurrentUser.require(), id);
    }

    @PostMapping("/api/missions/{id}/accept")
    public MissionDto accept(@PathVariable UUID id) {
        return service.accept(CurrentUser.requireVerified(), id);
    }

    @PostMapping("/api/missions/{id}/decline")
    public MissionDto decline(@PathVariable UUID id, @RequestBody(required = false) Map<String, String> body) {
        String note = body == null ? null : body.get("note");
        return service.decline(CurrentUser.require(), id, note == null ? null : note.substring(0, Math.min(300, note.length())));
    }

    @PostMapping("/api/missions/{id}/status")
    public MissionDto status(@PathVariable UUID id, @Valid @RequestBody StatusRequest req) {
        return service.updateStatus(CurrentUser.require(), id, req.status(), req.note());
    }

    @PostMapping("/api/missions/{id}/confirm-receipt")
    public MissionDto confirm(@PathVariable UUID id) {
        return service.confirmDelivery(CurrentUser.require(), id);
    }

    @GetMapping("/api/admin/missions")
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<MissionDto> adminList(@RequestParam(required = false) MissionStatus status,
                                              @RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "20") int size) {
        return service.adminSearch(CurrentUser.require(), status, Math.max(0, page), Math.min(Math.max(1, size), 50));
    }
}
