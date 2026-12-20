package com.foodrescue.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

class MailServiceTest {

    @SuppressWarnings("unchecked")
    private static ObjectProvider<JavaMailSender> provider(JavaMailSender sender) {
        ObjectProvider<JavaMailSender> p = mock(ObjectProvider.class);
        when(p.getIfAvailable()).thenReturn(sender);
        when(p.getObject()).thenReturn(sender);
        return p;
    }

    @Test
    void withoutHostOnlyLogs() {
        JavaMailSender sender = mock(JavaMailSender.class);
        MailService mail = new MailService(provider(sender), "", "", "");
        assertThat(mail.enabled()).isFalse();
        assertThat(mail.send("a@example.com", "Hi", "Body")).isFalse();
        verify(sender, never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void sendsWithConfiguredFromAddress() {
        JavaMailSender sender = mock(JavaMailSender.class);
        MailService mail = new MailService(provider(sender), "smtp.example.com", "FoodRescue <no-reply@example.com>", "user@example.com");
        assertThat(mail.send("asha@example.com", "Confirm your FoodRescue email", "Link")).isTrue();
        ArgumentCaptor<SimpleMailMessage> sent = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(sender).send(sent.capture());
        assertThat(sent.getValue().getFrom()).isEqualTo("FoodRescue <no-reply@example.com>");
        assertThat(sent.getValue().getTo()).containsExactly("asha@example.com");
        assertThat(sent.getValue().getSubject()).isEqualTo("Confirm your FoodRescue email");
        assertThat(sent.getValue().getText()).isEqualTo("Link");
    }

    @Test
    void fromFallsBackToUsername() {
        JavaMailSender sender = mock(JavaMailSender.class);
        MailService mail = new MailService(provider(sender), "smtp.example.com", " ", "user@example.com");
        mail.send("asha@example.com", "S", "B");
        ArgumentCaptor<SimpleMailMessage> sent = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(sender).send(sent.capture());
        assertThat(sent.getValue().getFrom()).isEqualTo("user@example.com");
    }

    @Test
    void aMailServerFailureDoesNotThrow() {
        JavaMailSender sender = mock(JavaMailSender.class);
        doThrow(new MailSendException("connection refused")).when(sender).send(any(SimpleMailMessage.class));
        MailService mail = new MailService(provider(sender), "smtp.example.com", "", "user@example.com");
        assertThat(mail.send("asha@example.com", "S", "B")).isFalse();
    }

    @Test
    void masksAddressesForTheLog() {
        assertThat(MailService.mask("asha@example.com")).isEqualTo("a***@example.com");
        assertThat(MailService.mask("a@example.com")).isEqualTo("***@example.com");
        assertThat(MailService.mask("nonsense")).isEqualTo("***");
        assertThat(MailService.mask(null)).isEmpty();
    }
}
