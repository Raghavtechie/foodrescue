-- FoodRescue V2: organization requirements, volunteers, donations, safety, reservations,
-- missions, notifications, verification, complaints, reviews and impact records.

-- ---------------------------------------------------------------- organizations
ALTER TABLE organizations
    ADD COLUMN description          VARCHAR(1000),
    ADD COLUMN phone                VARCHAR(20),
    ADD COLUMN daily_capacity_kg    NUMERIC(10,2),
    ADD COLUMN service_radius_km    INTEGER NOT NULL DEFAULT 10,
    ADD COLUMN veg_only             BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN accepted_categories  VARCHAR(200),
    ADD COLUMN excluded_allergens   VARCHAR(200),
    ADD COLUMN beneficiaries_served INTEGER,
    ADD CONSTRAINT chk_org_radius CHECK (service_radius_km BETWEEN 1 AND 200),
    ADD CONSTRAINT chk_org_capacity CHECK (daily_capacity_kg IS NULL OR daily_capacity_kg >= 0);

-- Uploaded proof (registration certificate, FSSAI licence, ID). Files live outside the web root.
CREATE TABLE verification_documents (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    doc_type        VARCHAR(40)  NOT NULL,
    original_name   VARCHAR(200) NOT NULL,
    stored_name     VARCHAR(80)  NOT NULL,
    content_type    VARCHAR(60)  NOT NULL,
    size_bytes      BIGINT       NOT NULL,
    uploaded_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_vdoc_owner ON verification_documents (owner_id);

-- Every human verification decision (organization, volunteer, household donation review).
CREATE TABLE verification_records (
    id           BIGSERIAL PRIMARY KEY,
    subject_type VARCHAR(20)  NOT NULL,
    subject_id   UUID         NOT NULL,
    decision     VARCHAR(20)  NOT NULL,
    reviewer_id  UUID REFERENCES users(id) ON DELETE SET NULL,
    notes        VARCHAR(1000),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_vr_subject CHECK (subject_type IN ('ORGANIZATION','VOLUNTEER','DONATION')),
    CONSTRAINT chk_vr_decision CHECK (decision IN ('VERIFIED','REJECTED','APPROVED','PENDING'))
);
CREATE INDEX ix_vr_subject ON verification_records (subject_type, subject_id);

-- ---------------------------------------------------------------- volunteers
CREATE TABLE volunteer_profiles (
    user_id             UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    vehicle_type        VARCHAR(20)  NOT NULL DEFAULT 'NONE',
    available_days      VARCHAR(60)  NOT NULL DEFAULT 'MON,TUE,WED,THU,FRI,SAT,SUN',
    available_from      TIME,
    available_to        TIME,
    service_radius_km   INTEGER      NOT NULL DEFAULT 5,
    bio                 VARCHAR(500),
    verification_status VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    accepting_missions  BOOLEAN      NOT NULL DEFAULT TRUE,
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_vol_vehicle CHECK (vehicle_type IN ('NONE','BICYCLE','TWO_WHEELER','CAR','VAN')),
    CONSTRAINT chk_vol_verif CHECK (verification_status IN ('PENDING','VERIFIED','REJECTED')),
    CONSTRAINT chk_vol_radius CHECK (service_radius_km BETWEEN 1 AND 100)
);
CREATE INDEX ix_vol_verif ON volunteer_profiles (verification_status);

-- ---------------------------------------------------------------- donations
CREATE TABLE donations (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    donor_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id        UUID REFERENCES organizations(id) ON DELETE SET NULL,
    title                  VARCHAR(120) NOT NULL,
    description            VARCHAR(1000),
    category               VARCHAR(30)  NOT NULL,
    food_type              VARCHAR(20)  NOT NULL,
    diet                   VARCHAR(10)  NOT NULL,
    quantity               NUMERIC(10,2) NOT NULL,
    available_quantity     NUMERIC(10,2) NOT NULL,
    quantity_unit          VARCHAR(10)  NOT NULL,
    estimated_weight_kg    NUMERIC(10,2),
    prepared_at            TIMESTAMPTZ  NOT NULL,
    best_before            TIMESTAMPTZ,
    collect_by             TIMESTAMPTZ  NOT NULL,
    storage                VARCHAR(20)  NOT NULL,
    allergens              VARCHAR(200),
    hygiene_attested       BOOLEAN      NOT NULL DEFAULT FALSE,
    pickup_address         VARCHAR(300) NOT NULL,
    city                   VARCHAR(80)  NOT NULL,
    latitude               DOUBLE PRECISION NOT NULL,
    longitude              DOUBLE PRECISION NOT NULL,
    pickup_instructions    VARCHAR(500),
    household              BOOLEAN      NOT NULL DEFAULT FALSE,
    status                 VARCHAR(20)  NOT NULL,
    review_notes           VARCHAR(1000),
    possible_duplicate_of  UUID REFERENCES donations(id) ON DELETE SET NULL,
    version                BIGINT       NOT NULL DEFAULT 0,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_don_category CHECK (category IN ('PREPARED_MEALS','FRUITS','VEGETABLES','BAKERY','PACKAGED_GROCERIES','DAIRY','OTHER')),
    CONSTRAINT chk_don_food_type CHECK (food_type IN ('PREPARED','PACKAGED','RAW_PRODUCE')),
    CONSTRAINT chk_don_diet CHECK (diet IN ('VEG','NON_VEG','VEGAN')),
    CONSTRAINT chk_don_unit CHECK (quantity_unit IN ('KG','SERVINGS','PACKETS','LITRES','ITEMS')),
    CONSTRAINT chk_don_storage CHECK (storage IN ('ROOM_TEMPERATURE','REFRIGERATED','FROZEN')),
    CONSTRAINT chk_don_status CHECK (status IN ('PENDING_REVIEW','AVAILABLE','FULLY_RESERVED','COMPLETED','CANCELLED','EXPIRED','REJECTED')),
    CONSTRAINT chk_don_qty CHECK (quantity > 0),
    -- The core reservation invariant: available stock can never go negative or exceed the listing.
    CONSTRAINT chk_don_available CHECK (available_quantity >= 0 AND available_quantity <= quantity),
    CONSTRAINT chk_don_deadline CHECK (collect_by > prepared_at),
    CONSTRAINT chk_don_lat CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_don_lng CHECK (longitude BETWEEN -180 AND 180)
);
CREATE INDEX ix_don_status_deadline ON donations (status, collect_by);
CREATE INDEX ix_don_donor ON donations (donor_id, created_at DESC);
CREATE INDEX ix_don_geo ON donations (latitude, longitude);
CREATE INDEX ix_don_category ON donations (category);

CREATE TABLE donation_images (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    donation_id  UUID NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
    stored_name  VARCHAR(80) NOT NULL UNIQUE,
    content_type VARCHAR(40) NOT NULL,
    size_bytes   BIGINT      NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_dimg_donation ON donation_images (donation_id);

-- Results of the automated eligibility checks and of human safety reviews.
CREATE TABLE safety_records (
    id           BIGSERIAL PRIMARY KEY,
    donation_id  UUID NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
    check_code   VARCHAR(40)  NOT NULL,
    outcome      VARCHAR(10)  NOT NULL,
    message      VARCHAR(500) NOT NULL,
    reviewer_id  UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_safety_outcome CHECK (outcome IN ('PASS','WARN','FAIL','REVIEW'))
);
CREATE INDEX ix_safety_donation ON safety_records (donation_id);

-- ---------------------------------------------------------------- reservations
CREATE TABLE reservations (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    donation_id      UUID NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
    requester_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id  UUID REFERENCES organizations(id) ON DELETE SET NULL,
    quantity         NUMERIC(10,2) NOT NULL,
    status           VARCHAR(20)  NOT NULL,
    idempotency_key  VARCHAR(80)  NOT NULL,
    expires_at       TIMESTAMPTZ  NOT NULL,
    note             VARCHAR(500),
    version          BIGINT       NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_res_qty CHECK (quantity > 0),
    CONSTRAINT chk_res_status CHECK (status IN ('HELD','CONFIRMED','COMPLETED','CANCELLED','EXPIRED','RELEASED'))
);
CREATE UNIQUE INDEX ux_res_idem ON reservations (requester_id, idempotency_key);
CREATE INDEX ix_res_donation ON reservations (donation_id);
CREATE INDEX ix_res_requester ON reservations (requester_id, created_at DESC);
CREATE INDEX ix_res_status_exp ON reservations (status, expires_at);

CREATE TABLE reservation_events (
    id             BIGSERIAL PRIMARY KEY,
    reservation_id UUID NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
    from_status    VARCHAR(20),
    to_status      VARCHAR(20) NOT NULL,
    actor_id       UUID REFERENCES users(id) ON DELETE SET NULL,
    note           VARCHAR(300),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_resev_res ON reservation_events (reservation_id);

-- ---------------------------------------------------------------- missions
CREATE TABLE missions (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id        UUID NOT NULL UNIQUE REFERENCES reservations(id) ON DELETE CASCADE,
    volunteer_id          UUID REFERENCES users(id) ON DELETE SET NULL,
    coordinator_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status                VARCHAR(20)  NOT NULL,
    self_pickup           BOOLEAN      NOT NULL DEFAULT FALSE,
    drop_address          VARCHAR(300),
    drop_latitude         DOUBLE PRECISION,
    drop_longitude        DOUBLE PRECISION,
    notes                 VARCHAR(500),
    failure_reason        VARCHAR(300),
    assigned_at           TIMESTAMPTZ,
    pickup_started_at     TIMESTAMPTZ,
    collected_at          TIMESTAMPTZ,
    delivered_at          TIMESTAMPTZ,
    delivery_confirmed_at TIMESTAMPTZ,
    version               BIGINT       NOT NULL DEFAULT 0,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_mission_status CHECK (status IN ('PENDING','ASSIGNED','PICKUP_STARTED','COLLECTED','DELIVERED','CANCELLED','FAILED'))
);
CREATE INDEX ix_mission_volunteer ON missions (volunteer_id, status);
CREATE INDEX ix_mission_coord ON missions (coordinator_id, status);
CREATE INDEX ix_mission_status ON missions (status);

CREATE TABLE mission_events (
    id          BIGSERIAL PRIMARY KEY,
    mission_id  UUID NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
    from_status VARCHAR(20),
    to_status   VARCHAR(20) NOT NULL,
    actor_id    UUID REFERENCES users(id) ON DELETE SET NULL,
    note        VARCHAR(300),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_mev_mission ON mission_events (mission_id);

-- ---------------------------------------------------------------- notifications
CREATE TABLE notifications (
    id         BIGSERIAL PRIMARY KEY,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type       VARCHAR(40)  NOT NULL,
    title      VARCHAR(160) NOT NULL,
    body       VARCHAR(500),
    link       VARCHAR(200),
    read_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_notif_user ON notifications (user_id, created_at DESC);
CREATE INDEX ix_notif_unread ON notifications (user_id) WHERE read_at IS NULL;

-- ---------------------------------------------------------------- complaints and reviews
CREATE TABLE complaints (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    donation_id     UUID REFERENCES donations(id) ON DELETE SET NULL,
    subject_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    category        VARCHAR(30)  NOT NULL,
    description     VARCHAR(2000) NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'OPEN',
    resolution      VARCHAR(1000),
    resolved_by     UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    resolved_at     TIMESTAMPTZ,
    CONSTRAINT chk_comp_category CHECK (category IN ('FOOD_SAFETY','MISREPRESENTATION','NO_SHOW','BEHAVIOUR','FRAUD','OTHER')),
    CONSTRAINT chk_comp_status CHECK (status IN ('OPEN','IN_REVIEW','RESOLVED','DISMISSED'))
);
CREATE INDEX ix_comp_status ON complaints (status, created_at DESC);

CREATE TABLE reviews (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mission_id  UUID NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating      SMALLINT NOT NULL,
    comment     VARCHAR(1000),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5)
);
CREATE UNIQUE INDEX ux_review_once ON reviews (mission_id, reviewer_id, subject_id);
CREATE INDEX ix_review_subject ON reviews (subject_id);

-- ---------------------------------------------------------------- impact
-- One row per delivered mission; the basis of every impact figure (never estimated from listings).
CREATE TABLE impact_records (
    id               BIGSERIAL PRIMARY KEY,
    mission_id       UUID NOT NULL UNIQUE REFERENCES missions(id) ON DELETE CASCADE,
    donation_id      UUID NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
    donor_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id  UUID REFERENCES organizations(id) ON DELETE SET NULL,
    category         VARCHAR(30)   NOT NULL,
    quantity         NUMERIC(10,2) NOT NULL,
    quantity_unit    VARCHAR(10)   NOT NULL,
    estimated_kg     NUMERIC(10,2) NOT NULL,
    estimated_meals  NUMERIC(10,1) NOT NULL,
    delivered_at     TIMESTAMPTZ   NOT NULL
);
CREATE INDEX ix_impact_delivered ON impact_records (delivered_at);
CREATE INDEX ix_impact_org ON impact_records (organization_id);
