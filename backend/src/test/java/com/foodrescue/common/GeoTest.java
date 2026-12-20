package com.foodrescue.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;

class GeoTest {

    @Test
    void bengaluruToMysoreIsAbout128Km() {
        assertEquals(128.0, Geo.distanceKm(12.9716, 77.5946, 12.2958, 76.6394), 2.0);
    }

    @Test
    void samePointIsZero() {
        assertEquals(0.0, Geo.distanceKm(12.97, 77.59, 12.97, 77.59), 1e-9);
    }

    @Test
    void nullSafeVersionReturnsNullWhenAPointIsUnknown() {
        assertNull(Geo.distanceKmOrNull(null, 77.59, 12.97, 77.59));
        assertEquals(Geo.distanceKm(12.0, 77.0, 13.0, 78.0), Geo.distanceKmOrNull(12.0, 77.0, 13.0, 78.0), 1e-9);
    }

    @Test
    void approximateRoundsToAboutOneKilometre() {
        assertEquals(12.97, Geo.approximate(12.97163));
        assertNull(Geo.approximate(null));
    }
}
