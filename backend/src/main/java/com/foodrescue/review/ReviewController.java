package com.foodrescue.review;

import com.foodrescue.common.CurrentUser;
import com.foodrescue.common.PageResponse;
import com.foodrescue.review.ReviewService.MissionReviewsDto;
import com.foodrescue.review.ReviewService.RatingSummary;
import com.foodrescue.review.ReviewService.ReviewDto;
import com.foodrescue.review.ReviewService.ReviewRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
public class ReviewController {
    private final ReviewService service;

    public ReviewController(ReviewService service) {
        this.service = service;
    }

    @PostMapping("/api/missions/{missionId}/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewDto create(@PathVariable UUID missionId, @Valid @RequestBody ReviewRequest req) {
        return service.create(CurrentUser.requireVerified(), missionId, req);
    }

    @GetMapping("/api/missions/{missionId}/reviews")
    public MissionReviewsDto forMission(@PathVariable UUID missionId) {
        return service.forMission(CurrentUser.require(), missionId);
    }

    @GetMapping("/api/users/{userId}/rating")
    public RatingSummary summary(@PathVariable UUID userId) {
        return service.summary(userId);
    }

    @GetMapping("/api/users/{userId}/reviews")
    public PageResponse<ReviewDto> received(@PathVariable UUID userId,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "20") int size) {
        return service.received(CurrentUser.require(), userId,
                PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 50)));
    }
}
