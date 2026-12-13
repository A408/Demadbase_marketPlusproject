# MarketPulse — Production Deployment Runbook

**Status (13 December 2026):** A Railway production environment is already running. The `marketpulse-web` frontend, `marketpulse-api` backend and MongoDB service have successful latest deployments from `main` commit `b3e5e67723b46b21313e5dc4f370c1abc4669b1b` (12 December 2026). The frontend is served at `https://marketpulse-web-production-5f59e6e5.up.railway.app`; the API is served at `https://marketpulse-api-production-cb01fa2b.up.railway.app` with `/api/v1/ready` configured as its health check. The MongoDB service has a persistent `/data/db` volume. The separate `demo-site/` application is not yet deployed as its own public site. Draft PRs #112–#115 are not part of the production deployment.

## Recommended topology

- **Backend API and realtime gateway:** Run the Docker image on a persistent Node.js container host such as Render. Do not deploy the Socket.IO server as a short-lived serverless function; the application uses authenticated WebSocket connections and scheduled reminder work.
- **Authenticated client:** Deploy the `client/` Vite application as a Vercel static project. Set `VITE_API_URL` to the public API base URL, including `/api/v1`.
- **Public demo site:** Deploy `demo-site/` separately as a static project. Set its `VITE_API_URL` to the same API base URL.
- **Database:** Use MongoDB Atlas with backups, TLS, restricted network access and an application-specific database user.
- **AI:** The backend uses the OpenAI-compatible provider configured by `AI_BASE_URL` and `AI_MODEL`. `AI_API_KEY` is preferred; `AI_GATEWAY_API_KEY` is a legacy fallback. Store the selected key only as a backend secret.

## Build the backend image

From the repository root:

```bash
docker build -f backend/Dockerfile -t marketpulse-backend:latest .
```

The image installs only production dependencies for the backend workspace and exposes port 5000. The container health check calls `/api/v1/ready`, which requires a live MongoDB connection.

## Required backend environment

Configure these values in the persistent hosting provider's secret/environment settings. Never commit production values.

| Variable | Requirement |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | The port provided by the host (defaults to 5000) |
| `MONGODB_URI` | Managed MongoDB connection string; not localhost |
| `JWT_ACCESS_SECRET` | Random secret with at least 32 characters; never the development fallback |
| `CORS_ORIGINS` | Comma-separated exact HTTPS origins for the client and demo site |
| `DEMO_COMPANY_ID` | Optional ObjectId for the demo company's activity attribution |
| `AI_API_KEY` | Preferred provider key; keep secret on the backend |\n| `AI_GATEWAY_API_KEY` | Optional legacy fallback; keep secret on the backend |
| `AI_MODEL` | Optional Gateway model ID; defaults to `openai/gpt-6.1-terra` |

The backend refuses production startup when the MongoDB URI, JWT secret or CORS origins are missing, when the development JWT fallback is used, or when CORS origins are not exact HTTPS origins.

## Frontend environment

For both static projects, configure:

```text
VITE_API_URL=https://api.example.com/api/v1
```

Use the actual deployed API hostname. Add the exact frontend origins to the backend's `CORS_ORIGINS` value.

Suggested Vercel project settings:
- Client project: `marketpulse-client`; root directory `client`; build command `npm run build`; output directory `dist`.
- Demo site project root directory: `demo-site`; build command `npm run build`; output directory `dist`.

The authenticated client is currently deployed on Railway. A separate deployment for `demo-site/` has not been verified; create it as a separate static project before advertising the consent-aware tracking demo publicly. Do not infer a public demo URL from the authenticated client URL.

## AI Copilot configuration

The AI Copilot calls the OpenAI-compatible Chat Completions endpoint configured by `AI_BASE_URL` from the backend. Configure `AI_API_KEY` (preferred) or the legacy `AI_GATEWAY_API_KEY` in the persistent backend host's secret manager. Do not put either key in `VITE_API_URL`, frontend variables, source code or logs. See [AI Copilot documentation](AI-COPILOT.md).

## First-deployment checklist

1. Create a dedicated production MongoDB database and restricted application user.
2. Connect the persistent backend host and configure backend secrets, including exact HTTPS CORS origins.
3. Deploy the backend container and wait for `/api/v1/ready` to return 200.
4. Configure the Vercel client project with `VITE_API_URL` and deploy a preview.
5. Create/link the demo-site static project and configure `VITE_API_URL`.
6. Create the initial Admin using the backend `admin:create` script; never expose the bootstrap password in logs or source control.
7. Verify login, role-based navigation, logout/revocation, authenticated Socket.IO connection, notification delivery and reconnect.
8. Verify consent rejection sends no website tracking events and consent acceptance sends only the allowed event fields.
9. Test the AI Copilot with each role and confirm role-scoped context, missing-key behavior, timeout and provider errors.
10. Confirm MongoDB backups, restore procedure, retention indexes and monitoring.
11. Test SIGTERM shutdown and verify the reminder scheduler, Socket.IO and database connection close cleanly.
12. Perform a production smoke test and document rollback steps.

## Operational limitations to address before launch

- Login rate limiting currently uses the process-local memory store. For multiple backend replicas, use a shared rate-limit store or ensure requests are consistently routed.
- The task reminder and workflow automation schedulers are process-local. Run a single API scheduler instance or introduce a distributed lease/queue before horizontally scaling the backend.
- Configure centralized logs, error reporting, uptime monitoring, alerting and a tested backup/restore process.
- Do not mark the system production-ready until a real deployment and smoke test have succeeded.

## Release boundary for the current feature work

The draft feature branches #112–#115 are not deployed. Production currently runs `main` at the commit recorded above. Do not deploy a feature branch or merge the draft PR chain until organisation-level tenant isolation, migration safety and cross-tenant tests are complete.

The Railway deployment configuration exposes the expected environment variable *names*, but secret values are not displayed in this runbook. Verify secret presence and validity in Railway's environment settings without copying values into GitHub or documentation. Confirm the actual AI provider key and model with a controlled authenticated smoke test before declaring AI features available.
