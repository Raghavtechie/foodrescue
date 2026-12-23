package com.foodrescue.demo;

import static org.assertj.core.api.Assertions.assertThat;

import com.foodrescue.config.AppProperties;
import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class DemoKeepAwakeTest {
    private final List<String> paths = new CopyOnWriteArrayList<>();
    private HttpServer server;
    private String url;

    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/", x -> {
            paths.add(x.getRequestURI().getPath());
            x.sendResponseHeaders(200, -1);
            x.close();
        });
        server.start();
        url = "http://127.0.0.1:" + server.getAddress().getPort();
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    private static DemoKeepAwake pinger(boolean demo, String url) {
        return new DemoKeepAwake(new AppProperties(null, null, null, null, null, null, null, null, new AppProperties.Demo(demo)), url);
    }

    @Test
    void demoRequestsItsOwnPublicHealthAddress() {
        assertThat(pinger(true, url).ping()).isEqualTo(200);
        assertThat(paths).containsExactly("/actuator/health");
    }

    @Test
    void doesNothingOutsideTheDemoOrWithoutAPublicAddress() {
        assertThat(pinger(false, url).ping()).isZero();
        assertThat(pinger(true, "").ping()).isZero();
        assertThat(paths).isEmpty();
    }

    @Test
    void aFailedRequestIsNotFatal() {
        server.stop(0);
        assertThat(pinger(true, url).ping()).isZero();
    }
}
