package com.foodrescue.notification;

import java.util.Collection;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Saves a notification and pushes it over WebSocket only after the surrounding transaction commits. */
@Service
public class NotificationService {
    private final NotificationRepository repository;
    private final NotificationSocketHandler socket;

    public NotificationService(NotificationRepository repository, NotificationSocketHandler socket) {
        this.repository = repository;
        this.socket = socket;
    }

    @Transactional
    public void notify(UUID userId, Notification.Type type, String title, String body, String link) {
        if (userId == null) return;
        Notification n = repository.save(new Notification(userId, type, title, body, link));
        NotificationDto dto = NotificationDto.of(n);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() { socket.push(userId, dto); }
            });
        } else {
            socket.push(userId, dto);
        }
    }

    @Transactional
    public void notifyAll(Collection<UUID> userIds, Notification.Type type, String title, String body, String link) {
        userIds.stream().distinct().forEach(id -> notify(id, type, title, body, link));
    }
}
