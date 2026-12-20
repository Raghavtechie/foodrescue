package com.foodrescue.common;

import java.time.ZoneId;

public final class TimeZones {
    /** The platform launches in India; days, availability windows and reports use IST. */
    public static final ZoneId APP = ZoneId.of("Asia/Kolkata");

    private TimeZones() {}
}
