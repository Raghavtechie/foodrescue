package com.foodrescue.notification;

import com.foodrescue.auth.JwtService;
import com.foodrescue.config.AppProperties;
import com.foodrescue.user.User;
import com.foodrescue.user.UserRepository;
import jakarta.servlet.http.Cookie;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

/** Rejects the WebSocket handshake unless it carries a valid session cookie for an active user. */
@Component
public class SocketAuthInterceptor implements HandshakeInterceptor {
    private final JwtService jwt;
    private final UserRepository users;
    private final String cookieName;

    public SocketAuthInterceptor(JwtService jwt, UserRepository users, AppProperties props) {
        this.jwt = jwt;
        this.users = users;
        this.cookieName = props.cookie().name();
    }

    @Override
    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                   WebSocketHandler handler, Map<String, Object> attributes) {
        if (!(request instanceof ServletServerHttpRequest servlet) || servlet.getServletRequest().getCookies() == null) {
            response.setStatusCode(HttpStatus.UNAUTHORIZED);
            return false;
        }
        Optional<UUID> userId = Optional.empty();
        for (Cookie c : servlet.getServletRequest().getCookies()) {
            if (cookieName.equals(c.getName())) userId = jwt.verify(c.getValue());
        }
        Optional<UUID> active = userId.flatMap(users::findById).filter(User::isActive).map(User::getId);
        if (active.isEmpty()) {
            response.setStatusCode(HttpStatus.UNAUTHORIZED);
            return false;
        }
        attributes.put(NotificationSocketHandler.USER_ATTR, active.get());
        return true;
    }

    @Override
    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
                               WebSocketHandler handler, Exception exception) {}
}
