# MarketPulse API

## Setup
Copy server/.env.example to server/.env from the repository root. Configure MONGODB_URI and a random JWT_ACCESS_SECRET of at least 32 characters. Production requires an explicitly configured secret.

Run npm install at the repository root, then npm run dev:server.

## Health
- GET /api/v1/health — process health
- GET /api/v1/ready — MongoDB readiness

## Authentication
- POST /api/v1/auth/login — returns a 15-minute JWT access token; rate limited.
- GET /api/v1/auth/me — Authorization: Bearer token required.
- POST /api/v1/auth/logout — client discards its stateless access token.
- POST /api/v1/auth/register — Admin-only account creation; no public self-registration.
- First Admin: set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD (minimum 12 characters), then run npm run admin:create in the server workspace.

## CRM
- GET/POST /api/v1/companies; GET/PATCH/DELETE /api/v1/companies/:id (delete Admin-only).
- GET/POST /api/v1/contacts; PATCH/DELETE /api/v1/contacts/:id.
- GET/POST /api/v1/leads; PATCH /api/v1/leads/:id and /:id/status.
All CRM endpoints require authentication. Sales representatives see their own accounts/leads; Sales Managers see own records and direct reports. Lead stage transitions are validated and Lost requires a reason.

## Website tracking and intent
- POST /api/v1/tracking/events — public, rate-limited, consent-required event ingestion.
- Set DEMO_COMPANY_ID in server/.env to the ObjectId of the account associated with the public demo site. Until configured, tracking returns TRACKING_NOT_CONFIGURED.
- The public demo stores a random visitor ID in localStorage and a session ID in sessionStorage only after consent. It does not send form contents, credentials or payment information.
- Events are deduplicated by X-Idempotency-Key. Scoring: homepage +5, product +10, pricing +20, brochure +15, contact +30, repeat session +10. Score is capped at 100; bands are Low 0–39, Medium 40–69 and High 70–100.
- Repeat-visit bonus is computed by the server from previous visitor sessions; the browser cannot award itself points.

## Not yet implemented
Campaigns, tasks, notifications, analytics and authenticated realtime events remain upcoming modules.
