# FoodRescue

**[Live demo](https://foodrescue-raghav.vercel.app)** · sample data; sign in with one click as a donor, NGO, volunteer, recipient or admin. The first visit after a quiet spell can take up to about 4 minutes while the free server wakes up.

FoodRescue connects people and businesses that have surplus food with NGOs, people in need and volunteers who can collect it, so good food is eaten instead of thrown away. It is built for India: times are shown in India time, the interface is in English and Hindi, and the food-safety rules follow common Indian practice for cooked and packaged food.

> **Before a public launch:** the Terms and Privacy pages are drafts and must be reviewed by a lawyer, and an SMTP mail provider must be configured (see [Email](#email)).

## What it does

| Who | What they can do |
| --- | --- |
| **Donors** (households, restaurants, caterers, shops) | Post surplus food with photos, quantity, allergens, storage and a collection deadline. Safety checks run on every listing. See who reserved it, edit or cancel it, and track their impact. |
| **NGOs and recipients** | Find food near them on a list or map, ranked by an explainable match score. Reserve it (the stock is held for a short time), then collect it themselves or ask for a volunteer. Confirm when it arrives, rate the people involved, and see a 7-day food forecast. |
| **Volunteers** | See open pickups nearby, accept one, and move it through *on the way*, *collected* and *delivered*, with a map and contact numbers. |
| **Administrators** | Work queues; review listings; verify organizations (with their documents) and volunteers; suspend and reactivate accounts; handle reports; see all missions, impact analytics, organization performance and the audit log; download CSV reports. |

Other things built in:

- **Food safety:** cooked food at room temperature must be collected within 4 hours of preparation, refrigerated within 24 hours, and so on (the exact rules are on the *Food safety* page and in `SafetyCheckService`). Listings from homes and unverified businesses wait for an admin. Nothing is ever described as "certified safe".
- **Fair reservations:** stock is taken atomically, so two people can never reserve the same servings. A repeated click books only once (`Idempotency-Key`), and an expired hold returns its food to the listing.
- **Live notifications** over WebSocket, with a notification centre.
- **Accessible, mobile-first UI**: charts have a table view, and the whole app works on a phone.

## Tech stack

- **Backend:** Java 21, Spring Boot 3.4 (Web, Security, Data JPA, Validation, WebSocket, Actuator), PostgreSQL 16, Flyway migrations, JWT in an HttpOnly `SameSite=Strict` cookie, BCrypt.
- **Frontend:** React 19, TypeScript (strict), Vite, Tailwind CSS 4, TanStack Query, React Router, Leaflet with OpenStreetMap tiles.
- **Tests:** JUnit 5 + Mockito + a real-database concurrency test; Vitest + Testing Library; browser end-to-end scripts with playwright-core.
- **Delivery:** Dockerfiles, docker-compose, GitHub Actions.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the parts fit together.

## Run it with Docker (easiest)

Needs Docker with Compose v2.

```bash
cp .env.example .env
# Edit .env: set DB_PASSWORD, JWT_SECRET (at least 32 random characters), ADMIN_EMAIL and ADMIN_PASSWORD.
docker compose up -d --build
```

Open <http://localhost:8080> and sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`. The stack (database, backend, nginx) is limited to about 900 MB of memory. Data lives in the `db-data` and `uploads` volumes.

Stop it with `docker compose down`. Add `-v` only if you also want to delete all data.

## Run it for development

Needs Java 21, Maven 3.9, Node.js 22 or newer, and PostgreSQL 16.

1. Create a database and a user, then copy `.env.example` to `.env` and fill it in. Set `APP_FRONTEND_URL=http://localhost:5173`. For local testing you can set `DEV_MAIL_LINKS=true` to see confirmation links on screen.
2. Backend (port 8080). It reads `../.env` and runs the Flyway migrations on start:
   ```bash
   cd backend
   mvn spring-boot:run
   ```
3. Frontend (port 5173). Vite forwards `/api` and `/ws` to the backend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. Open <http://localhost:5173>.

On Windows, `scripts\env.ps1` puts portable tools on the PATH and caps JVM memory, and `scripts\db.ps1 start|stop|status` runs a local PostgreSQL. `scripts\seed-demo.ps1` creates demo accounts and listings (password `DemoPass12345`).

## Tests

| What | Command | Notes |
| --- | --- | --- |
| Backend unit + integration | `cd backend && mvn test` | The integration test needs a `foodrescue_test` database on `localhost:5432` (same user and password as in `.env`). |
| Frontend unit | `cd frontend && npm test` | Vitest, one worker. |
| Frontend lint and types | `npx oxlint src` and `npx tsc -b` | |
| API smoke test | `scripts\smoke-test.ps1` | Against a running backend with `DEV_MAIL_LINKS=true`. |
| Browser end-to-end | `cd scripts/e2e && npm install && node run.mjs out` (also `admin.mjs`, `more.mjs`) | Drives the installed Microsoft Edge headless. Needs the backend, Vite, the demo data, and `FR_ADMIN_EMAIL` / `FR_ADMIN_PASSWORD`. |

GitHub Actions (`.github/workflows/ci.yml`) runs the backend tests against PostgreSQL, the frontend lint, type-check, tests and build, and then builds both Docker images.

## Configuration

All settings are environment variables. `.env.example` lists them with explanations. The important ones:

| Variable | Required | Meaning |
| --- | --- | --- |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | yes | PostgreSQL connection |
| `JWT_SECRET` | yes | Signs session tokens; at least 32 random characters |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | first run | Creates the first administrator if none exists |
| `APP_FRONTEND_URL` | yes in production | Public address of the site (email links, CORS, WebSocket origin check) |
| `COOKIE_SECURE` | yes in production | `true` behind HTTPS |
| `DEV_MAIL_LINKS` | no | **Development only:** shows email links on screen |

## Deploying

- Serve the site over **HTTPS** and set `COOKIE_SECURE=true` and `APP_FRONTEND_URL=https://your-domain`.
- Put a TLS-terminating proxy (Caddy, Traefik, a cloud load balancer) in front of the `web` service, or add TLS to `frontend/nginx.conf`.
- Back up the `db-data` and `uploads` volumes.
- Keep `DEV_MAIL_LINKS` false.

### Free public demo (portfolio link)

`DEPLOYMENT.md` walks through a free live demo: the website on Vercel (`your-name.vercel.app`), the API on
Render's free plan and the database on Neon's free plan. With `DEMO_MODE=true` the login page offers one-click
sample accounts for every role, sample listings refresh themselves, and every page shows a "sample data" banner.
Never turn `DEMO_MODE` on for a real deployment.

### Email

Address confirmation and password-reset emails go out over SMTP when `MAIL_HOST` is set (plus `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`; STARTTLS is on by default). Any provider works: Brevo, Amazon SES, Zoho, or Gmail with an app password for testing. Without `MAIL_HOST`, emails are only written to the backend log, which is fine for development. A mail failure is logged and never blocks sign-up; people can ask for the email again.

## Project layout

```
backend/            Spring Boot API (one package per feature: auth, donation, reservation, mission, admin, ...)
  src/main/resources/db/migration/   Flyway SQL migrations
frontend/           React app
  src/pages/public    public website     src/pages/dashboard   signed-in members
  src/pages/admin     admin area         src/components        layouts, UI kit, maps, charts
  src/i18n            English and Hindi text
scripts/            Windows helper scripts, demo data, smoke test, browser tests (e2e/)
docs/               Architecture notes
docker-compose.yml  Database + backend + web
```

## Security

See [SECURITY.md](SECURITY.md) for how the app protects accounts and data, and how to report a problem.
