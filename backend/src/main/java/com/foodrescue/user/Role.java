package com.foodrescue.user;

public enum Role {
    INDIVIDUAL_DONOR,
    BUSINESS_DONOR,
    NGO,
    VOLUNTEER,
    RECIPIENT,
    ADMIN;

    /** Roles that represent an organization and must go through organization verification. */
    public boolean isOrganization() {
        return this == BUSINESS_DONOR || this == NGO;
    }

    public boolean isDonor() {
        return this == INDIVIDUAL_DONOR || this == BUSINESS_DONOR;
    }
}
