# FoodRescue architecture

## Overview

```
Browser (React app)
   |  same origin: /api (JSON), /ws (WebSocket), static files
   v
nginx (Docker) or Vite dev server (development)
   |  proxies /api and /ws
   v
Spring Boot backend  ---->  PostgreSQL (Flyway migrations)
   |
   +--> upload folder (photos, verification documents)
```

Everything is served from one origin, so the session cookie can be `HttpOnly` and `SameSite=Strict`, and the browser never handles the token.

## Backend (`backend/`)

One package per feature, each with its entity, repository, service, controller and DTOs:

| Package | Responsibility |
| --- | --- |
| `auth`, `user` | Registration, sign-in, email confirmation, password reset, profile |
| `organization`, `verification`, `volunteer` | Organizations, verification documents and decisions, volunteer profiles |
| `donation` | Listings, photos, `SafetyCheckService`, `DuplicateDetector`, urgency, kg and meal estimates (`FoodMath`) |
| `matching` | Explainable 100-point match score between a listing and a requester |
| `reservation` | Atomic stock holds with expiry and `Idempotency-Key` replay (`ReservationLifecycle` locks the listing row) |
| `mission` | Pickup missions: self-pickup or volunteer, allowed transitions (`MissionStatus`), volunteer suggestions, impact records |
| `notification` | Stored notifications and WebSocket push at `/ws/notifications` |
| `review`, `complaint` | Ratings after delivery; reports to admins |
| `admin`, `audit` | Queues, verification, suspension, audit log |
| `analytics` | Impact totals, organization performance, forecasts, CSV reports (fixed SQL fragments, bound values) |
| `scheduling` | `ExpiryJob`: releases expired holds, expires missions past the deadline, closes old listings |
| `config`, `common`, `storage` | Security, CORS, rate limit, errors, file storage |

Key rules:

- **The server decides what is allowed.** Missions return `allowedActions` for the current user, and the UI shows only those buttons.
- **Stock can never go negative or be double-booked.** Reservations lock the listing row, and an integration test races 12 threads for 10 servings.
- **The backend leaves out null fields** from its JSON (`default-property-inclusion: non_null`). The frontend treats every nullable field as possibly missing.

## Frontend (`frontend/src/`)

- `lib/api.ts`: fetch wrapper that turns any error into an `ApiError` with the server's code, message and field errors.
- `lib/types.ts` mirrors the backend DTOs.
- `lib/auth.tsx`: `useMe`, `RequireAuth` (role-based routing), `safeNext` (no open redirects).
- `i18n/`: `en.ts` and `hi.ts`. `t` for typed keys, `tx` for keys built at runtime, `pick` for long page copy. Missing Hindi falls back to English.
- `pages/public`, `pages/dashboard`, `pages/admin`. The signed-in, admin and map pages load on demand (`lazy.ts` in each folder), so first-time visitors download only the public site.
- `components/`: layouts, a small UI kit (`ui.tsx`), `MapView` (Leaflet + OpenStreetMap), accessible charts (`Charts.tsx`, with a table view).
- Server state lives in TanStack Query. Query keys start with a domain (`donations`, `reservations`, `missions`, `dashboard`, `notifications`, `admin`) so a WebSocket notification can refresh exactly what changed.

## Data

PostgreSQL schema in `backend/src/main/resources/db/migration` (`V1__...`, `V2__core_platform.sql`, ...). Hibernate only validates the schema (`ddl-auto: validate`); every change is a new Flyway migration.

All times are stored in UTC and shown in India time (`Asia/Kolkata`).
