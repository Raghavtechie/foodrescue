package com.foodrescue.config;

import com.foodrescue.notification.NotificationSocketHandler;
import com.foodrescue.notification.SocketAuthInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {
    private final NotificationSocketHandler handler;
    private final SocketAuthInterceptor interceptor;
    private final AppProperties props;

    public WebSocketConfig(NotificationSocketHandler handler, SocketAuthInterceptor interceptor, AppProperties props) {
        this.handler = handler;
        this.interceptor = interceptor;
        this.props = props;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        // Origin check blocks cross-site WebSocket hijacking with the user's cookie.
        registry.addHandler(handler, "/ws/notifications")
                .addInterceptors(interceptor)
                .setAllowedOrigins(props.frontendUrl());
    }
}
