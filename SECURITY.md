# Security

## Reporting a problem

Please do not open a public issue for a security problem. Contact the maintainers privately instead.

> Before launch, add a security contact address here and on the Contact page (`VITE_CONTACT_EMAIL`).

## How FoodRescue protects accounts and data

**Sign-in and sessions**
- Passwords are hashed with BCrypt (cost 12). They must be 10 to 72 characters with a letter and a number.
- The session is a signed JWT in an `HttpOnly`, `SameSite=Strict` cookie, marked `Secure` when `COOKIE_SECURE=true`. Scripts in the page cannot read it, and other sites cannot send it.
- Sign-in, registration and password-reset requests are rate-limited per IP address (`AUTH_RATE_LIMIT`, default 20 per minute).
- Email confirmation and password-reset tokens are random, single-use and stored only as hashes.
- Suspending an account signs the person out and blocks sign-in.

**Access control**
- Every API endpoint checks the user's role on the server. Hiding a button in the UI is never the only protection.
- Mission actions are computed per user on the server (`allowedActions`), and status changes follow a fixed transition table.
- Pickup addresses and phone numbers are shown only to the people involved in a reservation or mission. Public listings show an approximate area.
- `?next=` redirects after sign-in accept only same-site paths.

**Data handling**
- Uploaded files are identified by their first bytes, not their name or the browser's claim. Only PDF, JPEG, PNG and WebP are accepted, up to 5 MB, and stored under random names outside the web root.
- SQL is parameterised. Analytics queries are built only from fixed fragments with bound values.
- Error responses never include stack traces or internal messages.
- Sign-ins, admin decisions, suspensions and changes to listings and reports are written to an audit log with the actor and IP address.
- Secrets (database password, JWT secret, admin password) come only from environment variables. Nothing secret is in the code, and `.env` is git-ignored.

**Browser**
- The backend denies framing. The nginx config adds a Content Security Policy (scripts only from the site itself; map tiles only from OpenStreetMap), `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy`.
- CORS and the WebSocket origin check allow only `APP_FRONTEND_URL`.

## Before going live

- Serve over HTTPS and set `COOKIE_SECURE=true`.
- Use a long random `JWT_SECRET`, and change it if it may have leaked (this signs everyone out).
- Keep `DEV_MAIL_LINKS=false`.
- Keep `DEMO_MODE=false`. Demo mode (for the public portfolio demo only, see `DEPLOYMENT.md`) adds a
  password-less `/api/auth/demo-login` for six shared sample accounts. Those accounts live under the reserved
  `demo.foodrescue.invalid` domain, cannot change their profile, password, organization or documents
  (`DemoGuardFilter`), and the demo admin is read-only. With the mode off the endpoint answers 404.
- Configure SMTP (`MAIL_HOST` and related settings) so confirmation and reset emails are really sent.
- Back up the database and the uploads volume, and keep the base images up to date.
