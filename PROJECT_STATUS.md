# FoodRescue: Project Status

Last updated: 2026-12-23, session 9 (resume from "Next steps" below)

## Done (Stage 1: environment)

- [x] Checked the PC: Windows 11, 7.7 GB RAM, i5-1235U, 276 GB free on C:. Only Node.js 24 / npm 11 was installed.
- [x] Installed portable tools (no admin, no Windows services) in `..\tools` (about 440 MB):
  - Java 21 (Temurin 21.0.13), Maven 3.9.9, PostgreSQL 16.6, Git 2.47 (MinGit)
- [x] Cut disk use from about 1.8 GB to 440 MB (removed downloaded zips, pgAdmin, docs)
- [x] Created a local PostgreSQL server with low-memory settings (64 MB shared buffers, 30 connections)
- [x] Created databases `foodrescue` and `foodrescue_test`
- [x] Generated a random DB password and JWT secret, stored only in `.env` (never commit it)
- [x] Wrote `scripts\env.ps1` (puts the tools on PATH) and `scripts\db.ps1` (start / stop / status for the database)
- [x] Maven dependencies downloaded; frontend packages installed (React 19, Vite, Tailwind 4, TanStack Query, Leaflet, react-leaflet)

## Backend (Stages 3-9): feature-complete, running and tested

Session 3: the backend starts (Flyway applied V1 and V2 to `foodrescue`; Hibernate validated every entity against the schema),
`mvn test` passes (34 tests), and `scripts\smoke-test.ps1` passes 63 checks covering a full rescue through the real HTTP API.

Written:
- [x] Flyway `V1` (users, organizations, auth tokens, audit log) and `V2__core_platform.sql`
  (donations, images, safety records, reservations and their events, missions and their events, notifications,
  verification documents and records, volunteer profiles, complaints, reviews, impact records)
- [x] Security: JWT in an HttpOnly SameSite=Strict cookie, BCrypt, per-IP rate limit on auth endpoints, safe JSON errors, audit service
- [x] Auth: register, login, logout, `/me`, email verification, forgot/reset/change password (`auth/AuthService`, `AuthController`)
- [x] `BootstrapAdmin`: creates the first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env` (no hardcoded password)
- [x] `MailService`: writes emails to the log (no mail provider). `DEV_MAIL_LINKS=true` also returns the verification link to the person registering, for local testing only
- [x] Donation model (`donation/Donation`), urgency (critical: 2 h or less, high: 6 h or less, normal), `FoodMath` (documented kg and meal estimates)
- [x] `SafetyCheckService`: food-safety eligibility checks (holding time for cooked food, best-before date, cold chain, hygiene, allergens). Household and unverified-business listings go to admin review; nothing is auto-certified as safe
- [x] `DuplicateDetector`, `MatchingService` (explainable 100-point score), `RequesterProfileService`
- [x] Notifications: entity, service, REST controller, WebSocket push at `/ws/notifications` (cookie-authenticated, origin-checked)
- [x] Volunteer profiles, verification documents and records, `FileStorageService` (file type detected from content, random names, 5 MB limit)
- [x] Reservation and mission entities and repositories; `MissionStatus` with allowed transitions

### Added in session 2 (2026-12-18)

- [x] `reservation/ReservationLifecycle` (row lock, returns stock exactly once, cancels uncollected missions; `force=true` fails a started pickup when the deadline passes)
- [x] `reservation/ReservationService`, `ReservationController`, `ReservationDtos`: atomic `takeStock`, `Idempotency-Key` header with replay, limits for unverified NGOs and recipients (10 units, 2 active), hold time (`RESERVATION_HOLD_MINUTES`, default 45), `releaseExpiredHolds()`
- [x] `donation/DonationService`, `DonationController`: create, edit, cancel, photos, public search (`/api/public/donations`), detail, safety records, admin review (`/api/admin/donations/pending`, `/{id}/review`), NGO alerts for new food
- [x] `mission/MissionService`, `MissionController`, `MissionDtos`, `VolunteerAllocationService`: self-pickup or volunteer, assign, accept, decline, status changes (the server returns the allowed actions), confirm receipt, volunteer suggestions, `missionsPastDeadline()` + `expireMission(id)` (session 3), impact record on delivery
- [x] `analytics/ImpactRecord` and its repository
- [x] `user/ProfileController` (`/api/profile`), `organization/OrganizationController` (my organization, verification documents, `/api/public/ngos`), `volunteer/VolunteerController` (`/api/volunteers/me`, `/nearby`)

Note for these files: anything that calls `takeStock` or `returnStock` (including `lifecycle.end`) clears the JPA persistence context, so re-read entities afterwards and do not rely on lazy fields of entities loaded before the call.

### Added in session 3 (2026-12-18, compiled)

- [x] Fixed the only compile error in the session 2 code: the two `Geo.distanceKm` overloads were ambiguous; the null-safe one is now `Geo.distanceKmOrNull`
- [x] `complaint/Complaint`, `ComplaintRepository`, `ComplaintService`, `ComplaintController`:
  - `POST /api/complaints`, `GET /api/complaints/mine`, `GET /api/complaints/{id}`
  - Admin: `GET /api/admin/complaints?status&category`, `POST .../{id}/review`, `POST .../{id}/close` (RESOLVED or DISMISSED, with a resolution that is sent to the reporter)
  - Anti-abuse rules: a complaint that names a listing comes only from someone involved in it; a complaint about a person must name a listing both people were in; at most 5 open complaints per reporter
- [x] `review/Review`, `ReviewRepository`, `ReviewService`, `ReviewController`:
  - `POST /api/missions/{id}/reviews` and `GET /api/missions/{id}/reviews` (returns who you can still rate)
  - `GET /api/users/{id}/rating` (average, any signed-in user) and `GET /api/users/{id}/reviews` (full text, only the person reviewed or an admin)
  - Only between the donor, the coordinator and the volunteer of a DELIVERED mission, within 14 days of delivery, once per pair, cannot be edited
- [x] `admin/AdminService`, `AdminController` (`/api/admin/...`):
  - `queues` (counts for each work queue)
  - `users` (search), `users/{id}` (profile, organization, volunteer profile, documents, verification history, rating, open complaints)
  - `users/{id}/suspend` and `/reactivate` (a reason is required; you cannot suspend yourself)
  - `organizations` and `organizations/{id}/verification`; `volunteers` and `volunteers/{userId}/verification` (rejecting needs a reason; verifying an organization needs at least one uploaded document; each decision writes a `VerificationRecord` and notifies the person)
  - `audit` (audit log)
- [x] `MissionService.releaseVolunteerMissions`: when a volunteer is suspended or loses verification, missions assigned but not started go back to PENDING and the coordinator is told. Missions already under way stay with the volunteer and their count is returned to the admin
- [x] Added explicit `countQuery` to the paged `join fetch` searches in `OrganizationRepository` and `VolunteerProfileRepository`

- [x] `analytics/AnalyticsService`, `AnalyticsController` (SQL via `NamedParameterJdbcTemplate`; SQL text only from fixed fragments, values always bound):
  - `GET /api/public/impact` (all-time and 30-day totals, by category, 12-week trend; cached 5 minutes)
  - `GET /api/analytics/me` (by role: donor, NGO or recipient, volunteer; impact plus activity such as expiry rate, reservations by status, success rate, average minutes from assignment to collection; plus rating)
  - `GET /api/analytics/forecast` (NGO or recipient, own) and `GET /api/admin/analytics/forecast?requesterId=`: average kg reserved per weekday over up to 8 weeks; refuses with a message below 28 days of history
  - `GET /api/admin/analytics/overview` (users by role, listings and missions by status, active donors and volunteers, fulfilment rate, expiry rate, average pickup time) and `/api/admin/analytics/organizations?days=`
  - CSV: `/api/admin/reports/impact.csv?from&to`, `/api/admin/reports/organizations.csv?days`, `/api/analytics/me/impact.csv` (own rows, without people's names). Dates are India time; at most one year
- [x] `scheduling/ExpiryJob` (every minute; `app.jobs.expiry-delay-ms`): releases expired holds, expires uncollected missions past the deadline, then closes listings past the deadline once no reservation is active (COMPLETED if any of it was delivered, else EXPIRED; donor gets a `LISTING_CLOSED` notification). Each item has its own transaction. `DonationRepository.closeIfPastDeadline` replaced the old expire queries
- [x] Excluded `UserDetailsServiceAutoConfiguration` (Spring's unused generated login and the password it logged)
- [x] Local `.env` now has `ADMIN_EMAIL=admin@foodrescue.local`, a random `ADMIN_PASSWORD` (read it from `.env`), and `DEV_MAIL_LINKS=true`
- [x] Tests (`mvn test`, 34 passing): `CsvTest`, `GeoTest`, `MissionStatusTest`, `AnalyticsRulesTest`, `ComplaintServiceTest`, `ReviewServiceTest` (Mockito), and `ReservationConcurrencyIntegrationTest` against `foodrescue_test` (12 threads racing for 10 servings: exactly 5 succeed and stock ends at 0; one booking for 6 concurrent repeats of an Idempotency-Key; expiry job). Test config: `src/test/resources/application-test.yml`. The database must be running
- [x] `scripts\smoke-test.ps1`: end-to-end run through the HTTP API (register and verify three roles, admin verification, listing approval, reserve, mission, delivery, reviews, complaints, analytics, CSV, suspend and reactivate, expiry job)

## Frontend (Stage 2+): in progress (session 4, 2026-12-18)

Done (in `frontend/src`, not yet type-checked or run):
- [x] Vite proxy for `/api` and `/ws` to port 8080 (`vite.config.ts`); TypeScript `strict` turned on
- [x] `lib/api.ts` (fetch wrapper, `ApiError` with field errors, Idempotency-Key helper), `lib/types.ts` (mirrors backend DTOs; weekdays fixed to `MON`..`SUN` as the backend expects)
- [x] Design tokens in `index.css` (green brand scale, ink/muted/line/canvas, card radius and shadows)
- [x] `lib/format.ts` (India-time dates, relative time, numbers, km, datetime-local conversion as IST)
- [x] `i18n/en.ts`, `i18n/hi.ts`, `i18n/index.tsx` (`t`, `tx` for runtime keys, `pick` for long page copy; Hindi falls back to English per key; choice saved in localStorage)
- [x] `lib/auth.tsx` (`useMe` on `/api/auth/me`, sign-out clears the cache, `RequireAuth` with roles, `safeNext` against open redirects)
- [x] `components/ui.tsx` (Button, fields, badges, StatusBadge, UrgencyBadge, Modal on `<dialog>`, Alert, EmptyState, Stat, Pagination, ChipGroup, Segmented)
- [x] `components/Logo.tsx` and `public/favicon.svg` (bowl with a sprouting leaf)
- [x] `lib/toast.tsx`; `lib/notifications.ts` (WebSocket `/ws/notifications` with backoff reconnect, unread count polled every 60 s as fallback, only in-app links followed)

Route plan (must match links the backend puts in notifications):
- Public: `/`, `/how-it-works`, `/donations` (find food), `/donations/:id`, `/map`, `/donors`, `/ngos`, `/volunteer`, `/impact`, `/food-safety`, `/about`, `/faq`, `/contact` (13), plus `/terms`, `/privacy`
- Auth: `/login`, `/register`, `/forgot-password`, `/reset-password?token=`, `/verify-email?token=`
- Signed in: `/dashboard`, `/dashboard/donations`, `/dashboard/donations/new`, `/dashboard/donations/:id`, `/dashboard/reservations`, `/dashboard/missions`, `/dashboard/missions/:id`, `/dashboard/volunteer`, `/dashboard/organization`, `/dashboard/complaints`, `/dashboard/complaints/:id`, `/dashboard/notifications`, `/dashboard/profile`
- Admin: `/admin`, `/admin/reviews`, `/admin/users`, `/admin/users/:id`, `/admin/organizations`, `/admin/volunteers`, `/admin/missions`, `/admin/complaints`, `/admin/analytics`, `/admin/audit`
- The original spec text is not saved in the project; the 13 public pages above are my choice of list

Also done in session 4, and run (`tsc -b` passes; `oxlint` only warnings; dev server and backend checked through the proxy):
- [x] `components/PublicLayout.tsx` (sticky header, mobile menu, EN/हिं switch, unread bell, footer, skip link), `MapView.tsx` (OSM tiles, urgency-coloured pins, approximate areas as circles, click to pick), `LocationPicker.tsx` (geolocation or map click), `DonationCard.tsx` (deadline countdown, veg/non-veg mark, stock bar, match score)
- [x] `main.tsx` (QueryClient: no retry on 4xx; I18n; Router; Toast), `App.tsx` router: `/` and `/login` are real; every other planned route shows a "being built" placeholder; `*` is a 404 page
- [x] `pages/public/HomePage.tsx` (hero, live totals from `/api/public/impact`, 3 most urgent listings, how it works, roles, safety, call to action; English and Hindi), `pages/auth/LoginPage.tsx` (with `AuthShell`, `?next=`), `pages/NotFoundPage.tsx`
- [x] Removed the Vite template files; added `src/test/setup.ts`
- [x] Fixed: signed-out `/api/auth/me` returns `{}` (the backend omits null fields), so `useMe` uses `?? null`. **Every nullable DTO field may be missing: compare with `!= null`, not `!== null`** (noted at the top of `types.ts`)

### Added in session 5 (2026-12-18): type-checked, linted, and browser-checked in session 6

- [x] `scripts\env.ps1` now caps JVM memory (see Decisions)
- [x] `pages/public/FindFoodPage.tsx` (`/donations`): search, near me + radius, category/diet/time/urgency filters, sort, list or map view; all filters live in the URL
- [x] `pages/public/DonationDetailPage.tsx` (`/donations/:id`): photos, details, map, safety checks, match breakdown, pickup details when allowed, reserve dialog (Idempotency-Key per opening, whole units for servings/packets/items), and the right message for signed-out, wrong role, unverified email, owner, closed
- [x] `pages/public/MapPage.tsx` (`/map`): food (urgency colours) and verified NGOs (blue) layers, legend, use my location (50 km)
- [x] `components/Content.tsx` (PageHero, Section, FeatureGrid, Steps, Checklist, CtaBand, Prose) and `components/Charts.tsx` (HBarChart, ColumnChart: single hue, hover/focus tooltips, table view; reuse them in dashboards)
- [x] `pages/public/InfoPages.tsx` (how it works, donors, NGOs, volunteer, about), `FoodSafetyPage.tsx` (numbers match `SafetyCheckService`), `ImpactPage.tsx`, `SupportPages.tsx` (FAQ, contact), `LegalPages.tsx` (terms, privacy: English, marked DRAFT; **a lawyer must review them before launch**)
- [x] Contact page shows an email only if `VITE_CONTACT_EMAIL` is set in `frontend/.env` (none invented)
- [x] `pages/auth/RegisterPage.tsx` (role chooser or `?role=`, org name for NGO/business, FSSAI for business, optional location, terms; dev confirmation link shown), `pages/auth/AccountPages.tsx` (forgot, reset with confirm, verify email once on arrival)
- [x] `usePublicImpact` moved to `lib/publicQueries.ts`; `match.*` labels added to en/hi
- Links used by these pages that the dashboard must honour: `/dashboard/complaints?new=1&donationId=...` (open the report form prefilled), `/dashboard/donations/:id` (owner's manage page), `/dashboard/reservations`

Session 6 browser check (headless Edge screenshots, signed out): home, find food, donation detail, map, impact, register, how it works, 404 all render with no JS errors. Fixed a crash on every page: `ScrollToTop` returned `window.scrollTo(...)` from `useEffect` (new Chromium returns a Promise there; effects must use braces). Signed-in pages were then built and checked too (below).
- Low-RAM way to run the backend: `mvn -q -o package -DskipTests` once, then `java -jar target\foodrescue-backend-0.1.0.jar` from `backend` (one JVM ~315 MB, no Maven JVM). Demo data: `.\scripts\seed-demo.ps1` (backend running) creates `demo-restaurant@example.com`, `demo-ngo@example.com`, `demo-volunteer@example.com` (verified), password `DemoPass12345`, plus listings (dev DB only). Note: `preparedAt` is required by the API for every listing.
### Added in session 6 (2026-12-18): signed-in dashboard, type-checked, linted and browser-tested end to end

- [x] `components/DashboardLayout.tsx`: own header (bell, language, sign out), sidebar per role (horizontal scroll on mobile), email-not-confirmed banner with resend, organization-not-verified banner
- [x] `lib/dashboard.ts` (queries, multipart `upload`, `isActiveListing`); `pages/dashboard/rows.tsx` (listing / reservation / mission rows)
- [x] `OverviewPage` (stats from `/api/analytics/me`, active items per role, weekly + category charts, NGO forecast, CSV), `ListingsPages` (my listings, manage: reservations for it, photos add/remove, cancel, safety checks), `DonationFormPage` (new + edit, duplicate warning with "post anyway", photos uploaded after create), `ReservationsPage` (arrange pickup: self or volunteer, cancel, history), `MissionsPages` (mine, open missions for volunteers, detail: action buttons from `allowedActions`, map, contacts, timeline, volunteer suggestions + assign, ratings), `SettingsPages` (profile, change password, organization incl. NGO matching settings, documents, volunteer profile), `InboxPages` (notifications, reports incl. `?new=1&donationId=`)
- [x] Routes in `App.tsx` with role guards; admin users are sent to `/admin` (still a placeholder)
- [x] `scripts/e2e/run.mjs` (playwright-core driving the installed Edge; `npm install` in `scripts/e2e` first; set `FR_ADMIN_EMAIL` / `FR_ADMIN_PASSWORD`): donor posts through the form, admin approves, NGO reserves + arranges a volunteer pickup, volunteer accepts and delivers, NGO confirms; 23 screenshots, **passed with no browser errors**. Expected behaviour seen: unverified business listings go to admin review; the same title twice in 24 h triggers the duplicate warning
- [x] Browser-checked in session 6 part 3 (`scripts/e2e/more.mjs`): individual donor, recipient, organization document upload + admin verification, editing a listing, Hindi text of the signed-in and admin screens

### Added in session 6, part 2 (2026-12-18): admin area, type-checked, linted and browser-tested

- [x] `pages/admin/AdminPages.tsx`: work queues (counts link to each screen, 30-day health figures), listing review (approve, or reject with notes; non-PASS safety checks shown), reports (filter by status/category, start review, close as resolved/dismissed with a resolution), all missions (detail reuses `MissionDetailPage` at `/admin/missions/:id`), audit log (filter by action); shared `Table` + `td`
- [x] `pages/admin/AdminPeople.tsx`: users (search, role and status filters), user detail (account, organization, volunteer profile, documents with download links, verification history, open reports about them), verification decision (only VERIFIED/REJECTED that differ from the current status are offered, as the backend allows; reject needs notes; verifying an organization is disabled until it has a document), suspend/reactivate with a 5-500 character reason; organizations (default PENDING) and volunteers lists
- [x] `pages/admin/AdminAnalytics.tsx`: totals, weekly meals, by category, accounts by role, listings and missions by status, organization performance (30/90/180/365 days, hold-expiry rate flagged above 30%), 7-day forecast (whole platform or one verified NGO), CSV downloads (impact by date range, organizations)
- [x] `/admin/*` routes in `App.tsx` (ADMIN only, `DashboardLayout`); the old "being built" placeholder is gone
- [x] `scripts/e2e/admin.mjs`: donor posts a listing that goes to review, admin approves it and it becomes public; organizations, user detail (verify blocked without documents; reject needs a reason); volunteers; suspend + reactivate the demo volunteer; reports; missions + detail; analytics + CSV; audit filter; notifications; profile; mobile; a donor opening `/admin` is sent to `/dashboard`. 22 screenshots, **passed with no browser errors**. The reject check only runs while the demo organization is PENDING; reset it with `UPDATE organizations SET verification_status='PENDING' WHERE name='Annapoorna Kitchen';` (`tools\pgsql\bin\psql.exe`, credentials in `.env`)
- Found and fixed while testing: the first decision form offered "Back to pending", which the backend refuses (`INVALID_DECISION`)

### Added in session 6, part 3 (2026-12-18): frontend tests and the remaining browser checks

- [x] Vitest: `npm test` (`vitest run --maxWorkers=1`, about 7 s, low RAM). 46 tests, all passing: `lib/format.test.ts` (IST datetime-local round trip, time left, relative time, Indian digit grouping, km, bytes), `lib/api.test.ts` (query building, error parsing, JSON vs upload requests, network failure), `i18n/i18n.test.tsx` (Hindi keys exist in English with the same placeholders, fallback, readable runtime keys, switching saves the choice and sets `<html lang>`), `lib/auth.test.tsx` (`RequireAuth` redirects for signed out / wrong role / admin, `safeNext` refuses off-site paths), `pages/admin/AdminQueuesPage.test.tsx` (counts, links, health figures). `src/test/setup.ts` now unmounts and clears localStorage after each test
- [x] `scripts/e2e/more.mjs`: home donor posts (goes to review) and edits the description, admin approves; recipient reserves 2, arranges a self-pickup and takes it to Delivered; a business uploads a PDF licence and the admin verifies it; Hindi screenshots of 18 signed-in and admin screens. **Passed with no browser errors.** On Hindi screens the only English left is names/data and the notification text, which the backend writes in English (a backend change would be needed to translate notifications)
- Extra demo accounts it creates (password `DemoPass12345`): `demo-home@example.com` (Kavya Nair, individual donor), `demo-recipient@example.com` (Arjun Das, recipient), `demo-bakery@example.com` (Farah Sheikh, business "Demo Bakery", verified)

### Added in session 6, part 4 (2026-12-18): Docker, CI, documentation, smaller first download

- [x] `backend/Dockerfile` (Maven build stage, then Temurin 21 JRE Alpine; non-root user; uploads volume `/data/uploads`; `MaxRAMPercentage=75`, SerialGC; health check on `/actuator/health`), `backend/.dockerignore`
- [x] `frontend/Dockerfile` (Node 24 build, then nginx 1.27 Alpine; build arg `VITE_CONTACT_EMAIL`), `frontend/nginx.conf` (SPA fallback, `/api` and `/ws` proxied to `backend:8080`, 12 MB uploads, CSP and other security headers, long cache for hashed assets, `/actuator` hidden), `frontend/.dockerignore`
- [x] `docker-compose.yml`: `db` (postgres:16-alpine, 256 MB), `backend` (512 MB, `SERVER_FORWARD_HEADERS_STRATEGY=native` so the rate limit and audit log see real client IPs behind nginx), `web` (64 MB, port `WEB_PORT`, default 8080). Reads `.env`; refuses to start without `DB_PASSWORD` and `JWT_SECRET`
- [x] `.github/workflows/ci.yml`: backend `mvn -B verify` against a PostgreSQL service; frontend lint, `tsc -b`, `npm test`, `vite build`; then both Docker images build
- [x] `README.md`, `docs/ARCHITECTURE.md`, `SECURITY.md` (claims checked against the code); `.env.example` lists every variable; `.gitignore` covers `scripts/e2e/node_modules` and screenshot folders
- [x] Code-splitting: the map pages, the sign-up page, the member dashboard and the admin area load on demand (`pages/*/lazy.ts`, `React.lazy` + `Suspense` in `App.tsx`). First download went from 808 KB (236 KB gzip) to 482 KB (147 KB gzip)
- **Not run here:** Docker is not installed on this laptop (kept that way to save disk and RAM), so the images and compose file have not been built locally. YAML reviewed by hand. The first GitHub Actions run will build them
- The git repository has no commits yet; nothing has been committed or pushed

### Session 6, part 5 (2026-12-18): full end-to-end review

- [x] Backend `mvn test`: 34/34 pass. Mockito now loads as a `-javaagent` (`maven-dependency-plugin:properties` + Surefire `argLine`), so the "self-attaching" warning is gone
- [x] Frontend: `npm test` 46/46, `tsc -b` and oxlint clean, `vite build` OK
- [x] Browser, against the code-split build: `run.mjs` (23 screens), `admin.mjs` (22), `more.mjs` (28): **no problems**. `more.mjs` made rerunnable (shows all organization statuses; repeated uploads)
- [x] Laptop: servers stopped, screenshots deleted after every check. C: has 280 GB free; the project with its tools uses about 1 GB

### Session 6, part 6 (2026-12-18): git, real email, more backend tests

- [x] Git: first commit `9446b5b` (198 files; checked that no value from `.env` is in any committed file). `.gitattributes` stores text with LF (CRLF only for `.ps1`) so Docker and CI files work on Linux. Nothing pushed: the user will create a GitHub repository after trying the app locally
- [x] Email: `spring-boot-starter-mail` (728 KB). `MailService` sends over SMTP when `MAIL_HOST` is set (`MAIL_PORT` 587, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, STARTTLS on, 5-10 s timeouts); otherwise it logs as before. A send failure is logged (address masked, body never logged) and does not break sign-up. Mail health check off so a mail outage cannot mark the app unhealthy. Wired into `docker-compose.yml`, `.env.example`, README, SECURITY
- [x] Backend tests now 56, all passing: `MailServiceTest` (5), `AuthFlowIntegrationTest` (6, real HTTP: register, duplicate 409, wrong password 401, HttpOnly + SameSite=Strict cookie, `/me`, weak password field error, confirmation token single-use, forgot-password gives the same answer for unknown emails, 401/403 on admin endpoints, logout clears the cookie), `SafetyCheckServiceTest` (11: holding limits 4/24/72 h, deadlines, hygiene, best-before, dairy cold chain, category vs type, review pathway, large listings, allergens)

To run the frontend: start the DB and backend as below, then `cd frontend; npx vite` and open http://localhost:5173

### Session 7 (2026-12-20): free public demo for a resume link

- [x] `DEMO_MODE` (off by default): `demo/DemoService` (six sample accounts under `demo.foodrescue.invalid`, random passwords; five sample listings re-posted through `DonationService` every 15 min when no live copy is left; household one auto-approved by the demo admin), `POST /api/auth/demo-login` (404 when off), `GET /api/public/config`, `demo/DemoGuardFilter` (sample accounts cannot change profile/password/org/documents; demo admin read-only). `BootstrapAdmin` now ignores the demo admin (`existsRealAdmin`)
- [x] Website: `DemoBanner` on every page, one-click demo buttons on the login page (en + hi), `VITE_REALTIME=off` skips the WebSocket
- [x] Hosting files: `frontend/vercel.json` (forwards `/api/*` to Render, SPA fallback, security headers), `render.yaml` (backend, free plan, Singapore), `DEPLOYMENT.md` (step by step: GitHub, Neon, Render, Vercel, UptimeRobot)
- [x] Tests: backend 62 pass (new `DemoModeIntegrationTest` 5, demo-off check in `AuthFlowIntegrationTest`), frontend 46 pass, `tsc -b` clean; `scripts/e2e/demo.mjs` browser check passed with no errors
- Local dev DB now also holds the demo accounts (harmless: they only work with `DEMO_MODE=true`)
- Not done yet (needs the user): GitHub repo + push, Neon, Render, Vercel accounts. Demo dashboards start at zero (no past deliveries are seeded)

### Session 7, part 2 (2026-12-20): going live (paused by the user mid-way)

Done:
- [x] GitHub: public repo https://github.com/Raghavtechie/foodrescue, pushed (`gh` CLI, portable, in `..\tools\gh`, signed in as Raghavtechie with `workflow` scope). Commits rewritten to author `Raghavtechie <208012465+Raghavtechie@users.noreply.github.com>` (local git config set too)
- [x] Secret scan before going public: no `.env` value in any commit; `.env` never committed
- [x] Neon: project `foodrescue` (`shy-dust-81424047`), region aws-ap-southeast-1, direct host `ep-sweet-hat-biunx1kz.c-5.ap-southeast-1.aws.neon.tech`, db `neondb`, user `neondb_owner`. Full connection details incl. password in `..\tools\neon-project.json` (outside the repo; never print it). `neonctl` signed in (profile DEFAULT, via `npx neonctl`)
- [x] Render: CLI in `..\tools\render\render.exe`, signed in, workspace `tea-dck0gtrtqb8s73fg4bng`. Service `foodrescue-api` = `srv-dck0hdeq1p3s738kn2k0`, free, Singapore, Docker, root `backend`, health `/actuator/health`, URL **https://foodrescue-api-0d4d.onrender.com**. Env set: DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET (random), APP_FRONTEND_URL=https://foodrescue-raghav.vercel.app (guess, fix once Vercel name is known), COOKIE_SECURE, DEMO_MODE, DEV_MAIL_LINKS, SERVER_FORWARD_HEADERS_STRATEGY. First deploy `dep-dck0hduq1p3s738kn3og` was "Build In Progress" when paused
- [x] `frontend/vercel.json` now forwards `/api` to https://foodrescue-api-0d4d.onrender.com (committed and pushed)
- First GitHub CI run: backend and frontend jobs passed; the docker job failed only because Maven Central answered 429 Too Many Requests (temporary)

### Session 8 (2026-12-21): LIVE

- [x] **Live demo: https://foodrescue-raghav.vercel.app** (Vercel project `raghavtechie/foodrescue-raghav`, `vercel` CLI signed in as raghavtechie, deployed from `frontend` with `npx vercel@latest --prod --yes`; `frontend/.vercel` + `.env.local` are git-ignored)
- [x] Render `APP_FRONTEND_URL` = https://foodrescue-raghav.vercel.app (set through the Render REST API with the CLI token from `~/.render/cli.yaml`: `PUT /v1/services/<id>/env-vars/<KEY>`; the CLI has no env-var command), redeployed
- [x] Checked through the live site: home, deep link, `/api/public/config` (demoMode true), demo NGO login + `/api/auth/me` (cookie works), public listings
- [x] CI: newest runs green, so the old failed run was not re-run
- [x] Keep-awake: `.github/workflows/keep-awake.yml` pings `/actuator/health` every 10 min (instead of UptimeRobot)
- Render free cold start takes about 4 min when asleep
- [x] Vercel linked to GitHub (user installed the Vercel GitHub app); project root directory set to `frontend` through the Vercel API, so a push to `main` redeploys the site. A manual CLI deploy must now run from the repo root (`npx vercel@latest --prod --yes`), not from `frontend`
- [x] Full rescue on the live site via API (demo NGO: reserve 1 kg, self-pickup mission, PICKUP_STARTED, COLLECTED, DELIVERED): all pass

### Session 9 (2026-12-23): always awake for free, and a new look (pushed to `main`)

- [x] Cause of the slow demo: Render slept (217 s to start) and GitHub's scheduled ping ran hours apart. Neon's 100 free compute hours would not cover a database awake 24/7
- [x] `/actuator/health` no longer queries the database; `minimum-idle: 0`; in demo mode `ExpiryJob` and `DemoService.refreshListings` run hourly (samples are re-posted with less than 75 min left). Checked: no queries during 40 s of health pings
- [x] Faster start: extracted jar, C1 only, class-data archive built in the Dockerfile (locally 7.9 s to 6.2 s with the archive; the Docker build itself is untested until CI runs)
- [x] `DemoKeepAwake`: on Render the demo requests its own public health address every 10 minutes (the user does not want to create an UptimeRobot account)
- [x] `ServerWaking` message on the website; failed requests reload by themselves
- [x] Fixed a race: concurrent repeats of one Idempotency-Key could get ALREADY_RESERVED (test now repeats 20 times)
- [x] Redesign: turmeric, tomato, plum, leaf, sky; Baloo 2 + Mukta (English and Hindi); new home page; food photos in `frontend/public/food` (sources in `lib/foodPhotos.ts`, shown on `/credits`); listings without a photo show one labelled "Illustration"
- [x] `scripts/e2e/look.mjs <outDir>`: desktop and phone screenshots, reports page errors and sideways scrolling

## Next steps (in order): resume here

- Optional backup, only if the demo is ever found asleep: a free UptimeRobot monitor on `https://foodrescue-api-0d4d.onrender.com/actuator/health`, every 5 minutes
- After a few days, check Neon's compute usage
- Ideas not started: delivery tracking page with a map, pickup code or QR at handover, matching-score test

0. Going-live leftovers (optional):
   a. The user should turn on 2FA for Vercel (https://vercel.com/account/settings/authentication)
   b. Check the keep-awake workflow runs (`gh run list -R Raghavtechie/foodrescue -w "Keep demo awake"`); GitHub may delay or skip some scheduled runs

1. Optional polish: translate server notifications (backend builds the text in English; could send a message key + values instead); tidy the old `only-export-components` lint warnings in `lib/auth.tsx`, `i18n/index.tsx`, `lib/toast.tsx`, `ui.tsx`, `MapView.tsx`, `LocationPicker.tsx` (they only affect hot reload)
2. Backend follow-ups: a test for the matching score (`MatchingService`); optionally translate server notifications
3. Documentation files, Dockerfiles, docker-compose, GitHub Actions, then a full end-to-end review

## Decisions made

- No PostGIS: distance search uses SQL on indexed latitude/longitude columns (saves space).
- No Redis locally: reservations and expiry are handled in PostgreSQL; caching is in-process.
- No Docker on this PC (too heavy for 8 GB RAM); Dockerfiles and CI will still be written.
- The laptop must never slow down (the user's firm rule). `scripts\env.ps1` caps every JVM (`JAVA_TOOL_OPTIONS`: 384 MB heap, SerialGC, C1 only; Maven itself 256 MB). Run one heavy thing at a time: check frontend code with `npx tsc -b` (no server needed); start DB + backend + Vite only for a real end-to-end check, and stop them right after.
- A donation is one food item (no separate `food_items` table) to keep listing simple.
- Public listings show an approximate location (about 1 km) and city; the exact pickup address goes only to the donor, an admin, and people with a reservation or mission for that donation.
- Logout clears the cookie; issued tokens stay valid until they expire (8 h). This is to be documented in SECURITY.md.

## Overall stage checklist

- [x] Stage 1: Environment
- [x] Stage 2: UI design system, logo, public website (13 pages): written, type-checked and checked in a browser
- [x] Stage 3: Spring Boot backend, Flyway database schema
- [x] Stage 4: Registration, login, roles, password reset, protected routes (done; route guards per role)
- [x] Stage 5: Donations: create, edit, cancel, images, food-safety checks (backend and frontend done; create and edit browser-tested)
- [x] Stage 6: NGO, recipient and volunteer dashboards and workflows (browser-tested end to end)
- [x] Stage 7: Matching score, urgency, atomic reservations with expiry (backend and frontend done; reserve flow browser-tested)
- [x] Stage 8: OpenStreetMap maps, WebSocket notifications, notification centre (done; maps and notifications browser-checked)
- [x] Stage 9: Admin dashboard, verification, complaints, audit logs, impact analytics (backend and frontend done; browser-tested)
- [x] Stage 10: Tests (JUnit, Mockito, Vitest), security hardening (backend: 34 tests and a smoke script; frontend: 46 Vitest tests and three browser end-to-end scripts)
- [x] Stage 11: Dockerfiles, docker-compose, GitHub Actions, documentation files (written; Docker not run locally)
- [x] Stage 12: Full end-to-end review (session 6: all automated and browser tests pass)

## How to resume

1. Open PowerShell in this folder.
2. `.\scripts\db.ps1 start` starts the database (`.\scripts\db.ps1 stop` stops it).
3. `. .\scripts\env.ps1` puts Java, Maven, Git and psql on PATH.
4. Backend: `cd backend; mvn spring-boot:run` (API on port 8080; the admin login is `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`).
5. Tests: `cd backend; mvn test` (needs the database running). With the app running, `.\scripts\smoke-test.ps1` checks a full rescue end to end.
