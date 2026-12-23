package com.foodrescue.scheduling;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import com.foodrescue.config.AppProperties;
import com.foodrescue.donation.DonationRepository;
import com.foodrescue.mission.MissionService;
import com.foodrescue.notification.NotificationService;
import com.foodrescue.reservation.ReservationService;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionTemplate;

class ExpiryJobTest {
    private final DonationRepository donations = mock(DonationRepository.class);
    private final Instant start = Instant.parse("2026-12-23T10:00:00Z");

    private ExpiryJob job(boolean demo) {
        var props = new AppProperties(null, null, null, null, null, null, null, null, new AppProperties.Demo(demo));
        return new ExpiryJob(props, mock(ReservationService.class), mock(MissionService.class), donations,
                mock(NotificationService.class), mock(TransactionTemplate.class));
    }

    @Test
    void demoTouchesTheDatabaseOnlyOnceAnHour() {
        ExpiryJob job = job(true);
        assertThat(job.tick(start)).isTrue();
        for (int minute = 1; minute < 60; minute++) assertThat(job.tick(start.plusSeconds(minute * 60L))).isFalse();
        assertThat(job.tick(start.plusSeconds(3600))).isTrue();
        verify(donations, times(2)).findOpenPastDeadline(any());
    }

    @Test
    void realDeploymentRunsEveryTime() {
        ExpiryJob job = job(false);
        assertThat(job.tick(start)).isTrue();
        assertThat(job.tick(start.plusSeconds(60))).isTrue();
    }
}
