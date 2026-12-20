package com.foodrescue.notification;

import java.time.Instant;

public record NotificationDto(Long id, String type, String title, String body, String link, boolean read, Instant createdAt) {
    public static NotificationDto of(Notification n) {
        return new NotificationDto(n.getId(), n.getType().name(), n.getTitle(), n.getBody(), n.getLink(),
                n.getReadAt() != null, n.getCreatedAt());
    }
}
