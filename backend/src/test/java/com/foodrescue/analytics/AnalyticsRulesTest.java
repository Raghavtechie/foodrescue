package com.foodrescue.analytics;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.foodrescue.common.ApiException;
import com.foodrescue.common.TimeZones;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class AnalyticsRulesTest {

    @Test
    void rateIsNullWithNothingToDivideBy() {
        assertNull(AnalyticsService.rate(0, 0));
        assertEquals(new BigDecimal("0.333"), AnalyticsService.rate(1, 3));
        assertEquals(new BigDecimal("1.000"), AnalyticsService.rate(4, 4));
    }

    @Test
    void rangeDefaultsToTheLast30Days() {
        LocalDate[] r = AnalyticsService.resolveRange(null, null);
        assertEquals(LocalDate.now(TimeZones.APP), r[1]);
        assertEquals(r[1].minusDays(30), r[0]);
    }

    @Test
    void rangeMustRunForwardsAndBeAtMostAYear() {
        LocalDate d = LocalDate.of(2026, 6, 1);
        ApiException reversed = assertThrows(ApiException.class, () -> AnalyticsService.resolveRange(d, d.minusDays(1)));
        assertEquals("INVALID_RANGE", reversed.getCode());
        assertThrows(ApiException.class, () -> AnalyticsService.resolveRange(d, d.plusDays(367)));
        assertEquals(d.plusDays(366), AnalyticsService.resolveRange(d, d.plusDays(366))[1]);
    }
}
