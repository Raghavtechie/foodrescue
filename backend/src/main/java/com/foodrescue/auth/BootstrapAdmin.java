package com.foodrescue.auth;

import com.foodrescue.config.AppProperties;
import com.foodrescue.user.Role;
import com.foodrescue.user.User;
import com.foodrescue.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Creates the first administrator from ADMIN_EMAIL / ADMIN_PASSWORD when no admin exists. No password is hardcoded. */
@Component
public class BootstrapAdmin implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(BootstrapAdmin.class);
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final AppProperties props;

    public BootstrapAdmin(UserRepository users, PasswordEncoder encoder, AppProperties props) {
        this.users = users;
        this.encoder = encoder;
        this.props = props;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        var cfg = props.bootstrapAdmin();
        if (cfg == null || cfg.email() == null || cfg.email().isBlank() || users.existsByRole(Role.ADMIN)) return;
        if (cfg.password() == null || cfg.password().length() < 12) {
            log.warn("ADMIN_EMAIL is set but ADMIN_PASSWORD is missing or shorter than 12 characters; no admin created.");
            return;
        }
        if (users.existsByEmailIgnoreCase(cfg.email())) {
            log.warn("ADMIN_EMAIL belongs to an existing non-admin account; no admin created.");
            return;
        }
        User admin = new User(cfg.email().trim().toLowerCase(), encoder.encode(cfg.password()), "Platform Administrator", Role.ADMIN);
        admin.setEmailVerified(true);
        users.save(admin);
        log.info("Created the first administrator account from ADMIN_EMAIL.");
    }
}
