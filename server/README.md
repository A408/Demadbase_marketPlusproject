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

Create the first administrator by setting ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD (minimum 12 characters), then running npm run admin:create in the server workspace. Remove bootstrap variables after use.

## CRM APIs
All CRM endpoints require authentication.
- GET/POST /api/v1/companies
- GET/PATCH/DELETE /api/v1/companies/:id (delete is Admin-only)
- GET/POST /api/v1/contacts
- PATCH/DELETE /api/v1/contacts/:id
- GET/POST /api/v1/leads
- PATCH /api/v1/leads/:id
- PATCH /api/v1/leads/:id/status

Sales representatives see only their assigned accounts/leads. Sales managers see their own records and direct reports. Admin and Marketing Manager can view company accounts. Lead routes are limited to Admin and Sales roles. Leads enforce ordered pipeline transitions and require a loss reason when marked Lost.

## Not yet implemented
Website tracking, buying intent scoring, campaigns, tasks, notifications, analytics and authenticated realtime events remain upcoming modules.
