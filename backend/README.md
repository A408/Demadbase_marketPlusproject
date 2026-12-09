# MarketPulse API

## Setup
Copy backend/.env.example to backend/.env from the repository root. Configure MONGODB_URI and a random JWT_ACCESS_SECRET of at least 32 characters. Production requires an explicitly configured secret.

Run npm install at the repository root, then npm run dev:backend.

## Health
- GET /api/v1/health — process health
- GET /api/v1/ready — MongoDB readiness

## Authentication and users
- POST /api/v1/auth/login — returns a 15-minute JWT access token; rate limited.
- GET /api/v1/auth/me — Authorization: Bearer token required.
- POST /api/v1/auth/logout — client discards its stateless access token.
- POST /api/v1/auth/register — Admin-only account creation; no public self-registration.
- First Admin: set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD (minimum 12 characters), then run npm run admin:create in the backend workspace.
- GET /api/v1/users and PATCH /api/v1/users/:id — Admin-only user directory, role, active status and Sales Manager assignment.

## CRM
- GET/POST /api/v1/companies; GET/PATCH/DELETE /api/v1/companies/:id (delete Admin-only).
- GET/POST /api/v1/contacts; PATCH/DELETE /api/v1/contacts/:id.
- GET/POST /api/v1/leads; PATCH /api/v1/leads/:id and /:id/status.
Sales representatives see their own accounts/leads; Sales Managers see own records and direct reports. Admin can assign accounts to sales users. Companies with contacts or leads cannot be deleted; mark them Inactive instead. Lead stage transitions are validated and Lost requires a reason.

## Website tracking and intent
- POST /api/v1/tracking/events — public, rate-limited, consent-required event ingestion.
- Set up the sample company by setting ADMIN_EMAIL, then run npm run demo:seed in the backend workspace. Copy the printed ObjectId to DEMO_COMPANY_ID in backend/.env.
- Visitor and session identifiers are created only after consent. Events are deduplicated by X-Idempotency-Key.
- Scoring: homepage +5, product +10, pricing +20, brochure +15, contact +30, repeat session +10. Score is capped at 100; bands are Low 0–39, Medium 40–69 and High 70–100.
- Crossing into High intent creates an in-app notification for the account owner.

## Campaigns
Campaign routes are Admin/Marketing Manager only:
- GET/POST /api/v1/campaigns
- PATCH/DELETE /api/v1/campaigns/:id
- GET /api/v1/campaigns/:id/summary
- GET/POST /api/v1/campaigns/:id/accounts
- PATCH /api/v1/campaigns/:id/accounts/:companyId
Audience rules can constrain industry, intent band and lifecycle. Engagement states: Targeted, Engaged, Responded, Converted and Suppressed.

## Tasks and notifications
- GET/POST /api/v1/tasks; PATCH /api/v1/tasks/:id; DELETE is Admin-only.
- GET /api/v1/notifications; PATCH /api/v1/notifications/:id/read; PATCH /api/v1/notifications/read-all.
Task status is Pending, In Progress or Completed. Overdue is derived from dueAt and incomplete status. Tasks can be assigned within a Sales Manager's reporting team. The server runs a reminder sweep every 10 minutes and creates deduplicated due-soon/overdue notifications.

## Not yet implemented
Analytics dashboards and authenticated realtime Socket.IO events remain upcoming modules.
