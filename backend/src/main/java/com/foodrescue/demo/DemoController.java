package com.foodrescue.demo;

import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Tells the web app whether this is the public demo, and which sample accounts it can offer. */
@RestController
public class DemoController {
    private final DemoService demo;

    public DemoController(DemoService demo) {
        this.demo = demo;
    }

    public record DemoAccount(DemoService.DemoRole role, String name) {}

    public record PublicConfig(boolean demoMode, List<DemoAccount> demoAccounts) {}

    @GetMapping("/api/public/config")
    public PublicConfig config() {
        if (!demo.enabled()) return new PublicConfig(false, List.of());
        List<DemoAccount> accounts = DemoService.roles().entrySet().stream()
                .map((Map.Entry<DemoService.DemoRole, String> e) -> new DemoAccount(e.getKey(), e.getValue()))
                .toList();
        return new PublicConfig(true, accounts);
    }
}
