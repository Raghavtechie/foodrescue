package com.foodrescue.mission;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class MissionStatusTest {

    @Test
    void happyPathIsAllowed() {
        assertTrue(MissionStatus.PENDING.canMoveTo(MissionStatus.ASSIGNED));
        assertTrue(MissionStatus.ASSIGNED.canMoveTo(MissionStatus.PICKUP_STARTED));
        assertTrue(MissionStatus.PICKUP_STARTED.canMoveTo(MissionStatus.COLLECTED));
        assertTrue(MissionStatus.COLLECTED.canMoveTo(MissionStatus.DELIVERED));
    }

    @Test
    void stepsCannotBeSkipped() {
        assertFalse(MissionStatus.PENDING.canMoveTo(MissionStatus.DELIVERED));
        assertFalse(MissionStatus.ASSIGNED.canMoveTo(MissionStatus.COLLECTED));
        assertFalse(MissionStatus.PICKUP_STARTED.canMoveTo(MissionStatus.DELIVERED));
    }

    @Test
    void cancellingIsOnlyPossibleBeforePickupStarts() {
        assertTrue(MissionStatus.PENDING.canMoveTo(MissionStatus.CANCELLED));
        assertTrue(MissionStatus.ASSIGNED.canMoveTo(MissionStatus.CANCELLED));
        assertFalse(MissionStatus.PICKUP_STARTED.canMoveTo(MissionStatus.CANCELLED));
        assertFalse(MissionStatus.COLLECTED.canMoveTo(MissionStatus.CANCELLED));
    }

    @Test
    void finalStatesAreFinal() {
        for (MissionStatus end : new MissionStatus[] { MissionStatus.DELIVERED, MissionStatus.CANCELLED, MissionStatus.FAILED }) {
            for (MissionStatus next : MissionStatus.values()) {
                assertFalse(end.canMoveTo(next), end + " -> " + next);
            }
        }
    }
}
