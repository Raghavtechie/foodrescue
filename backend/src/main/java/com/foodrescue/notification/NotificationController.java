package com.foodrescue.notification;

import com.foodrescue.common.ApiException;
import com.foodrescue.common.CurrentUser;
import com.foodrescue.common.PageResponse;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationRepository repository;

    public NotificationController(NotificationRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public PageResponse<NotificationDto> list(@RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "20") int size) {
        UUID me = CurrentUser.require().id();
        return PageResponse.of(repository.findByUserIdOrderByCreatedAtDesc(me,
                PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 50))), NotificationDto::of);
    }

    @GetMapping("/unread-count")
    public Map<String, Long> unread() {
        return Map.of("count", repository.countByUserIdAndReadAtIsNull(CurrentUser.require().id()));
    }

    @PostMapping("/{id}/read")
    @Transactional
    public NotificationDto markRead(@PathVariable Long id) {
        UUID me = CurrentUser.require().id();
        Notification n = repository.findById(id).filter(x -> x.getUserId().equals(me))
                .orElseThrow(() -> ApiException.notFound("Notification"));
        n.markRead(Instant.now());
        return NotificationDto.of(n);
    }

    @PostMapping("/read-all")
    @Transactional
    public Map<String, Integer> markAllRead() {
        return Map.of("updated", repository.markAllRead(CurrentUser.require().id(), Instant.now()));
    }
}
