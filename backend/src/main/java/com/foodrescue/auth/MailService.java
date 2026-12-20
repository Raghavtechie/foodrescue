package com.foodrescue.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Sends account emails (address confirmation, password reset) over SMTP when MAIL_HOST is set.
 * Without MAIL_HOST, messages only go to the application log, which is enough for local development.
 * A mail failure is logged and never breaks the request: people can ask for the email again.
 */
@Service
public class MailService {
    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    private final ObjectProvider<JavaMailSender> sender;
    private final String host;
    private final String from;

    public MailService(ObjectProvider<JavaMailSender> sender,
                       @Value("${spring.mail.host:}") String host,
                       @Value("${app.mail.from:}") String from,
                       @Value("${spring.mail.username:}") String username) {
        this.sender = sender;
        this.host = host == null ? "" : host.trim();
        this.from = from != null && !from.isBlank() ? from.trim() : (username == null ? "" : username.trim());
    }

    /** True when a mail server is configured and emails really leave the app. */
    public boolean enabled() {
        return !host.isEmpty() && sender.getIfAvailable() != null;
    }

    /** Returns true if the email was handed to the mail server. */
    public boolean send(String to, String subject, String body) {
        if (!enabled()) {
            log.info("\n=== EMAIL (not sent: set MAIL_HOST to send real email) ===\nTo: {}\nSubject: {}\n\n{}\n==========================================================",
                    to, subject, body);
            return false;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        if (!from.isEmpty()) message.setFrom(from);
        message.setTo(to);
        message.setSubject(subject);
        message.setText(body);
        try {
            sender.getObject().send(message);
            log.info("Email \"{}\" sent to {}", subject, mask(to));
            return true;
        } catch (MailException e) {
            // Never log the body: it contains a one-time link.
            log.warn("Could not send email \"{}\" to {}: {}", subject, mask(to), e.getMessage());
            return false;
        }
    }

    /** a***@example.com: enough to trace a delivery problem without putting full addresses in the log. */
    static String mask(String email) {
        if (email == null) return "";
        int at = email.indexOf('@');
        return at <= 1 ? "***" + (at >= 0 ? email.substring(at) : "") : email.charAt(0) + "***" + email.substring(at);
    }
}
