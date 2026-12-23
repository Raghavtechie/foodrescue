package com.foodrescue.demo;

import com.foodrescue.config.AppProperties;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Public demo only: Render's free plan stops a service after 15 minutes without incoming requests, and starting it
 * again takes minutes. So the running demo requests its own public health address every 10 minutes. Render sets
 * RENDER_EXTERNAL_URL itself; anywhere else it is empty and this does nothing. The health address does not use the
 * database, which can therefore still sleep.
 */
@Component
public class DemoKeepAwake {
    private static final Logger log = LoggerFactory.getLogger(DemoKeepAwake.class);

    private final AppProperties props;
    private final String publicUrl;

    public DemoKeepAwake(AppProperties props, @Value("${RENDER_EXTERNAL_URL:}") String publicUrl) {
        this.props = props;
        this.publicUrl = publicUrl;
    }

    /** Returns the HTTP status, or 0 when nothing was sent or the request failed. */
    @Scheduled(initialDelayString = "PT1M", fixedDelayString = "PT10M")
    public int ping() {
        if (!props.demoEnabled() || publicUrl.isBlank()) return 0;
        try (HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build()) {
            HttpRequest req = HttpRequest.newBuilder(URI.create(publicUrl + "/actuator/health")).timeout(Duration.ofSeconds(30)).build();
            int status = http.send(req, HttpResponse.BodyHandlers.discarding()).statusCode();
            log.info("Keep-awake ping: {}", status);
            return status;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return 0;
        } catch (Exception e) {
            log.warn("Keep-awake ping failed: {}", e.toString());
            return 0;
        }
    }
}
