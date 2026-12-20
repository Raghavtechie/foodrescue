package com.foodrescue.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Local stand-in for an email provider: messages go to the application log.
 * To send real mail, replace this bean with one backed by SMTP or a transactional mail API.
 */
@Service
public class MailService {
    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    public void send(String to, String subject, String body) {
        log.info("\n=== EMAIL (not sent: no mail provider configured) ===\nTo: {}\nSubject: {}\n\n{}\n=====================================================",
                to, subject, body);
    }
}
