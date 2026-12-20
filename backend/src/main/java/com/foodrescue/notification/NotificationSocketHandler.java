package com.foodrescue.notification;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

/**
 * Server-to-client push channel at /ws/notifications. The user is identified during the
 * handshake from the session cookie (see {@link SocketAuthInterceptor}); clients cannot
 * subscribe to anyone else's notifications.
 */
@Component
public class NotificationSocketHandler extends TextWebSocketHandler {
    static final String USER_ATTR = "userId";
    private static final Logger log = LoggerFactory.getLogger(NotificationSocketHandler.class);

    private final Map<UUID, Set<WebSocketSession>> sessions = new ConcurrentHashMap<>();
    private final ObjectMapper mapper;

    public NotificationSocketHandler(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        UUID userId = (UUID) session.getAttributes().get(USER_ATTR);
        sessions.computeIfAbsent(userId, k -> ConcurrentHashMap.newKeySet())
                .add(new ConcurrentWebSocketSessionDecorator(session, 5_000, 64 * 1024));
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        UUID userId = (UUID) session.getAttributes().get(USER_ATTR);
        Set<WebSocketSession> set = sessions.get(userId);
        if (set != null) {
            set.removeIf(s -> s.getId().equals(session.getId()));
            if (set.isEmpty()) sessions.remove(userId);
        }
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        // The channel is push-only; client messages (e.g. keep-alive pings) are ignored.
    }

    public void push(UUID userId, NotificationDto dto) {
        Set<WebSocketSession> set = sessions.get(userId);
        if (set == null) return;
        try {
            TextMessage msg = new TextMessage(mapper.writeValueAsString(Map.of("kind", "notification", "data", dto)));
            for (WebSocketSession s : set) {
                if (s.isOpen()) {
                    try {
                        s.sendMessage(msg);
                    } catch (IOException | IllegalStateException e) {
                        log.debug("Dropping notification to a closed socket: {}", e.getMessage());
                    }
                }
            }
        } catch (IOException e) {
            log.warn("Could not serialize notification", e);
        }
    }

    public int connectedUsers() { return sessions.size(); }
}
