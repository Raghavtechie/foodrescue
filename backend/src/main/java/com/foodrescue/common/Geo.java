package com.foodrescue.common;

/** Great-circle distance helpers. PostGIS is not required: the data set per city is small. */
public final class Geo {
    private static final double EARTH_RADIUS_KM = 6371.0088;

    private Geo() {}

    public static double distanceKm(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    /** Null-safe: returns null when either point is unknown. */
    public static Double distanceKmOrNull(Double lat1, Double lon1, Double lat2, Double lon2) {
        if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
        return distanceKm(lat1.doubleValue(), lon1.doubleValue(), lat2.doubleValue(), lon2.doubleValue());
    }

    /** Rounds a coordinate to about 1 km so a public map never reveals an exact address. */
    public static Double approximate(Double coordinate) {
        return coordinate == null ? null : Math.round(coordinate * 100.0) / 100.0;
    }

    /** Degrees of latitude spanned by a distance, for a cheap bounding-box prefilter. */
    public static double latDelta(double km) { return km / 111.0; }

    public static double lonDelta(double km, double atLat) {
        return km / (111.0 * Math.max(0.01, Math.cos(Math.toRadians(atLat))));
    }

    public static String osmDirectionsUrl(double lat, double lon) {
        return "https://www.openstreetmap.org/directions?to=" + lat + "%2C" + lon;
    }
}
