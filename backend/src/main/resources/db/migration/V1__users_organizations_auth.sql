-- FoodRescue V1: identity, organizations, auth tokens, audit trail.

CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(254) NOT NULL,
    password_hash   VARCHAR(100) NOT NULL,
    full_name       VARCHAR(120) NOT NULL,
    phone           VARCHAR(20),
    role            VARCHAR(30)  NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    email_verified  BOOLEAN      NOT NULL DEFAULT FALSE,
    city            VARCHAR(80),
    latitude        DOUBLE PRECISION,
    longitude       DOUBLE PRECISION,
    preferred_language VARCHAR(5) NOT NULL DEFAULT 'en',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_users_role CHECK (role IN ('INDIVIDUAL_DONOR','BUSINESS_DONOR','NGO','VOLUNTEER','RECIPIENT','ADMIN')),
    CONSTRAINT chk_users_status CHECK (status IN ('ACTIVE','SUSPENDED')),
    CONSTRAINT chk_users_lat CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_users_lng CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180)
);
CREATE UNIQUE INDEX ux_users_email ON users (lower(email));
CREATE INDEX ix_users_role ON users (role);

CREATE TABLE organizations (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type                VARCHAR(20)  NOT NULL,
    name                VARCHAR(160) NOT NULL,
    registration_number VARCHAR(60),
    fssai_license       VARCHAR(20),
    address             VARCHAR(300),
    city                VARCHAR(80),
    latitude            DOUBLE PRECISION,
    longitude           DOUBLE PRECISION,
    verification_status VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_org_type CHECK (type IN ('NGO','BUSINESS')),
    CONSTRAINT chk_org_verif CHECK (verification_status IN ('PENDING','VERIFIED','REJECTED'))
);
CREATE UNIQUE INDEX ux_org_owner ON organizations (owner_id);
CREATE INDEX ix_org_type_status ON organizations (type, verification_status);

-- One-time tokens (email verification, password reset). Only a SHA-256 hash is stored.
CREATE TABLE auth_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose     VARCHAR(20) NOT NULL,
    token_hash  CHAR(64)    NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_token_purpose CHECK (purpose IN ('EMAIL_VERIFY','PASSWORD_RESET'))
);
CREATE UNIQUE INDEX ux_auth_tokens_hash ON auth_tokens (token_hash);
CREATE INDEX ix_auth_tokens_user ON auth_tokens (user_id, purpose);

CREATE TABLE audit_logs (
    id           BIGSERIAL PRIMARY KEY,
    actor_id     UUID REFERENCES users(id) ON DELETE SET NULL,
    action       VARCHAR(60)  NOT NULL,
    entity_type  VARCHAR(40),
    entity_id    VARCHAR(64),
    details      VARCHAR(1000),
    ip_address   VARCHAR(45),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_audit_created ON audit_logs (created_at DESC);
CREATE INDEX ix_audit_actor ON audit_logs (actor_id);
