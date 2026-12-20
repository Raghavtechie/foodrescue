package com.foodrescue.mission;

import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

/** Rescue mission lifecycle. Every transition is validated here, on the server. */
public enum MissionStatus {
    PENDING, ASSIGNED, PICKUP_STARTED, COLLECTED, DELIVERED, CANCELLED, FAILED;

    private static final Map<MissionStatus, Set<MissionStatus>> ALLOWED = Map.of(
            PENDING, EnumSet.of(ASSIGNED, CANCELLED),
            // ASSIGNED -> PENDING happens when the volunteer declines the mission.
            ASSIGNED, EnumSet.of(PENDING, PICKUP_STARTED, CANCELLED),
            PICKUP_STARTED, EnumSet.of(COLLECTED, FAILED),
            COLLECTED, EnumSet.of(DELIVERED, FAILED),
            DELIVERED, EnumSet.noneOf(MissionStatus.class),
            CANCELLED, EnumSet.noneOf(MissionStatus.class),
            FAILED, EnumSet.noneOf(MissionStatus.class));

    public boolean canMoveTo(MissionStatus next) {
        return ALLOWED.get(this).contains(next);
    }

    public boolean isTerminal() {
        return this == DELIVERED || this == CANCELLED || this == FAILED;
    }

    /** Food has physically left the donor. */
    public boolean isPastPickup() {
        return this == COLLECTED || this == DELIVERED;
    }
}
