package com.foodrescue.complaint;

import com.foodrescue.common.CurrentUser;
import com.foodrescue.common.PageResponse;
import com.foodrescue.complaint.ComplaintService.CloseRequest;
import com.foodrescue.complaint.ComplaintService.ComplaintDto;
import com.foodrescue.complaint.ComplaintService.FileRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
public class ComplaintController {
    private final ComplaintService service;

    public ComplaintController(ComplaintService service) {
        this.service = service;
    }

    @PostMapping("/api/complaints")
    @ResponseStatus(HttpStatus.CREATED)
    public ComplaintDto file(@Valid @RequestBody FileRequest req) {
        return service.file(CurrentUser.requireVerified(), req);
    }

    @GetMapping("/api/complaints/mine")
    public PageResponse<ComplaintDto> mine(@RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "20") int size) {
        return service.mine(CurrentUser.require().id(), pageOf(page, size));
    }

    @GetMapping("/api/complaints/{id}")
    public ComplaintDto get(@PathVariable UUID id) {
        return service.get(CurrentUser.require(), id);
    }

    // ---- admin (the /api/admin/** path is restricted to ADMIN in SecurityConfig)

    @GetMapping("/api/admin/complaints")
    public PageResponse<ComplaintDto> search(@RequestParam(required = false) Complaint.Status status,
                                             @RequestParam(required = false) Complaint.Category category,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int size) {
        return service.search(status, category, pageOf(page, size));
    }

    @PostMapping("/api/admin/complaints/{id}/review")
    public ComplaintDto startReview(@PathVariable UUID id) {
        return service.startReview(CurrentUser.require().id(), id);
    }

    @PostMapping("/api/admin/complaints/{id}/close")
    public ComplaintDto close(@PathVariable UUID id, @Valid @RequestBody CloseRequest req) {
        return service.close(CurrentUser.require().id(), id, req);
    }

    private static PageRequest pageOf(int page, int size) {
        return PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 50));
    }
}
