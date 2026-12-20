package com.foodrescue.admin;

import com.foodrescue.admin.AdminService.AuditDto;
import com.foodrescue.admin.AdminService.DecisionRequest;
import com.foodrescue.admin.AdminService.OrganizationAdminDto;
import com.foodrescue.admin.AdminService.QueueSummary;
import com.foodrescue.admin.AdminService.ReasonRequest;
import com.foodrescue.admin.AdminService.SuspendResult;
import com.foodrescue.admin.AdminService.UserDetail;
import com.foodrescue.admin.AdminService.VolunteerAdminDto;
import com.foodrescue.common.CurrentUser;
import com.foodrescue.common.PageResponse;
import com.foodrescue.organization.OrganizationController.OrganizationDto;
import com.foodrescue.organization.OrganizationType;
import com.foodrescue.organization.VerificationStatus;
import com.foodrescue.user.Role;
import com.foodrescue.user.UserDto;
import com.foodrescue.user.UserStatus;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.bind.annotation.*;

/** All routes are under /api/admin/**, which SecurityConfig restricts to the ADMIN role. */
@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final AdminService service;

    public AdminController(AdminService service) {
        this.service = service;
    }

    @GetMapping("/queues")
    public QueueSummary queues() {
        return service.queues();
    }

    // ---- users

    @GetMapping("/users")
    public PageResponse<UserDto> users(@RequestParam(required = false) Role role,
                                       @RequestParam(required = false) UserStatus status,
                                       @RequestParam(required = false) String q,
                                       @RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "20") int size) {
        return service.searchUsers(role, status, q, pageOf(page, size));
    }

    @GetMapping("/users/{id}")
    public UserDetail user(@PathVariable UUID id) {
        return service.userDetail(id);
    }

    @PostMapping("/users/{id}/suspend")
    public SuspendResult suspend(@PathVariable UUID id, @Valid @RequestBody ReasonRequest req) {
        return service.suspend(CurrentUser.require(), id, req.reason());
    }

    @PostMapping("/users/{id}/reactivate")
    public UserDto reactivate(@PathVariable UUID id, @Valid @RequestBody ReasonRequest req) {
        return service.reactivate(CurrentUser.require(), id, req.reason());
    }

    // ---- organizations

    @GetMapping("/organizations")
    public PageResponse<OrganizationAdminDto> organizations(@RequestParam(required = false) OrganizationType type,
                                                            @RequestParam(required = false) VerificationStatus status,
                                                            @RequestParam(defaultValue = "0") int page,
                                                            @RequestParam(defaultValue = "20") int size) {
        return service.searchOrganizations(type, status, pageOf(page, size));
    }

    @PostMapping("/organizations/{id}/verification")
    public OrganizationDto decideOrganization(@PathVariable UUID id, @Valid @RequestBody DecisionRequest req) {
        return service.decideOrganization(CurrentUser.require(), id, req);
    }

    // ---- volunteers

    @GetMapping("/volunteers")
    public PageResponse<VolunteerAdminDto> volunteers(@RequestParam(required = false) VerificationStatus status,
                                                      @RequestParam(defaultValue = "0") int page,
                                                      @RequestParam(defaultValue = "20") int size) {
        return service.searchVolunteers(status, pageOf(page, size));
    }

    @PostMapping("/volunteers/{userId}/verification")
    public VolunteerAdminDto decideVolunteer(@PathVariable UUID userId, @Valid @RequestBody DecisionRequest req) {
        return service.decideVolunteer(CurrentUser.require(), userId, req);
    }

    // ---- audit log

    @GetMapping("/audit")
    public PageResponse<AuditDto> audit(@RequestParam(required = false) String action,
                                        @RequestParam(defaultValue = "0") int page,
                                        @RequestParam(defaultValue = "50") int size) {
        return service.auditLog(action, PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100)));
    }

    private static PageRequest pageOf(int page, int size) {
        return PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 50));
    }
}
