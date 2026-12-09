# MarketPulse API

## Setup
From the repository root, copy server/.env.example to server/.env. Set MONGODB_URI and a random JWT_ACCESS_SECRET with at least 32 characters. Production requires an explicitly configured secret.

Install dependencies with npm install, then run npm run dev:server.

## Health endpoints
- GET /api/v1/health — process health
- GET /api/v1/ready — MongoDB readiness

## Authentication (Phase 1)
- POST /api/v1/auth/login — email/password; returns a 15-minute JWT access token.
- GET /api/v1/auth/me — requires Authorization: Bearer <token>.
- POST /api/v1/auth/logout — client must discard the stateless access token. Server-side revocation is not implemented in this phase.
- POST /api/v1/auth/register — Admin-only user creation. The public cannot self-register or select a role.

Login is rate-limited. Passwords are hashed with bcryptjs. Roles are Admin, Sales Manager, Sales Representative and Marketing Manager. Every protected route must use authenticate and the relevant authorize middleware.

## Create the first administrator
Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD (minimum 12 characters) in the environment, then run from the server workspace:

npm run admin:create

The script creates exactly one initial Admin account and refuses to overwrite an existing email. Remove the bootstrap variables from the environment after use.

## Current limitation
Companies, contacts, leads, activity tracking, intent, campaigns, tasks, notifications and analytics are planned modules and are not yet exposed as complete APIs.
