# MarketPulse — Production Deployment Runbook

**Last reconciled:** 14 December 2026  
**Repository:** [A408/Demadbase_marketPlusproject](https://github.com/A408/Demadbase_marketPlusproject)

## Current deployment topology

The currently documented production endpoints are:

- **Frontend:** https://marketpulse-client.vercel.app
- **Backend API:** https://marketpulse-api-production-cb01fa2b.up.railway.app
- **Readiness check:** https://marketpulse-api-production-cb01fa2b.up.railway.app/api/v1/ready
- **API base path:** `/api/v1`

The separate sample/demo website was removed. The MarketPulse landing page and in-app Product Tour are part of the main client.

The deployment history recorded the Vercel frontend as READY and the Railway API as online. A successful deployment or readiness response is not a substitute for a complete authenticated production acceptance test. Recheck both providers before every release.

## Architecture

- **Frontend:** React/Vite static client deployed on Vercel from `client/`.
- **Backend:** Express + Socket.IO service deployed on Railway. Keep this on a persistent service because realtime sockets and scheduled jobs require a long-running process.
- **Database:** MongoDB managed deployment. Confirm backups, restore access, network restrictions and database user permissions in the provider console.
- **AI Copilot:** Groq-compatible Chat Completions API called only from the backend.

## Build and validate locally

Requirements: Node.js 22 and a reachable MongoDB test database.

```bash
npm ci
npm test
npm run build
npm run test:integration
npm run test:e2e
```

The integration and browser suites require their documented isolated test environment. Never point them at production data.

Build the backend container when validating container deployment:

```bash
docker build -f backend/Dockerfile -t marketpulse-backend:release .
```

## Required backend environment

Set secrets in Railway's backend service variables, never in Git:

| Variable | Requirement |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | Railway-provided port |
| `MONGODB_URI` | Managed MongoDB connection string |
| `JWT_ACCESS_SECRET` | Unique random secret, at least 32 characters |
| `CORS_ORIGINS` | Exact HTTPS frontend origins |
| `AI_API_KEY` | Groq API key; optional if Copilot is intentionally disabled |
| `AI_BASE_URL` | `https://api.groq.com/openai/v1` |
| `AI_MODEL` | `openai/gpt-oss-120b` |
| `RESEND_API_KEY` | Optional; required for password-reset email delivery |
| `EMAIL_FROM` | Verified sender when email delivery is enabled |
| `APP_URL` | `https://marketpulse-client.vercel.app` |

Never add any real secret to `.env.example`, frontend variables, source control, logs or issue comments. The browser must not receive a `VITE_`-prefixed AI credential.

## Frontend environment

Configure the Vercel client project with:

```text
VITE_API_URL=https://marketpulse-api-production-cb01fa2b.up.railway.app/api/v1
```

Configure the backend CORS allowlist with the exact production client origin. Preview origins should be added only when intentionally required.

## Release smoke-test checklist

1. Confirm the intended commit is on `main` and CI is green.
2. Confirm the Vercel production deployment uses that commit and is READY.
3. Confirm the Railway API deployment uses the intended backend commit.
4. Verify `/api/v1/health` and `/api/v1/ready` as supported by the current API.
5. Sign in with approved test accounts for Admin, Sales Manager, Sales Representative and Marketing Manager.
6. Verify role and record access at the API boundary, not only by checking visible navigation.
7. Verify account/contact/lead/task/campaign workflows and analytics against known test records.
8. Verify consent rejection produces no tracking event and consent acceptance sends only permitted fields.
9. Verify the AI Copilot with each role using the configured model; confirm provider/model in its status response and test an authenticated streamed response.
10. Verify password-reset email only if Resend is configured.
11. Verify notification delivery, reconnect behavior, reminder scheduling and graceful shutdown.
12. Confirm backups, restore procedure, monitoring, alerting and rollback instructions.

## Known release limitations

- The current schemas do not provide organizationId-based tenant isolation. The current role-based Copilot context and record scoping must not be represented as multi-tenant security.
- Process-local rate limiting and reminder/workflow scheduling require a shared store or a single-instance operational constraint before horizontally scaling the API.
- Production signup and full role-by-role CRUD acceptance must be explicitly tested with approved disposable accounts; CI against a test database does not prove those production journeys.
- Centralized observability, backup/restore drills, and rollback procedures require operational verification.

Do not describe the system as multi-tenant or fully production-hardened until the relevant code, migration, automated authorization tests and operational checks are complete.
