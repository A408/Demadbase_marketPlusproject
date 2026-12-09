# MarketPulse — Production Deployment Runbook

**Status:** Backend container and production environment configuration are implemented and CI-verified. No Vercel project is linked to this repository and no production deployment has been created or smoke-tested.

## Recommended topology

- **Backend API and realtime gateway:** Run the Docker image on a persistent Node.js container host. Do not deploy the Socket.IO server as a short-lived serverless function; the application uses authenticated WebSocket connections and scheduled reminder work.
- **Authenticated client:** Deploy the `client/` Vite application as a static site. Set `VITE_API_URL` to the public API base URL, including `/api/v1`.
- **Public demo site:** Deploy `demo-site/` separately as a static site. Set its `VITE_API_URL` to the same API base URL.
- **Database:** Use a managed MongoDB deployment with backups, TLS, restricted network access and an application-specific database user.

The Vercel account lookup for `A408/Demadbase_marketPlusproject` returned no linked project. No project or public deployment was created as part of this repository work.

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

The backend refuses production startup when the MongoDB URI, JWT secret or CORS origins are missing, when the development JWT fallback is used, or when CORS origins are not exact HTTPS origins.

## Frontend environment

For both static projects, configure:

```text
VITE_API_URL=https://api.example.com/api/v1
```

Use the actual deployed API hostname. Add the exact frontend origins to the backend's `CORS_ORIGINS` value.

Suggested Vercel project settings:
- Client project root directory: `client`; build command `npm run build`; output directory `dist`.
- Demo site project root directory: `demo-site`; build command `npm run build`; output directory `dist`.

A Vercel project must be explicitly linked to the Git repository before these settings can be applied. The current account lookup found no existing linked project.

## First-deployment checklist

1. Create a dedicated production MongoDB database and restricted application user.
2. Configure backend secrets and exact HTTPS CORS origins.
3. Deploy the backend container to a persistent host and wait for `/api/v1/ready` to return 200.
4. Create/link the client and demo-site static projects and configure `VITE_API_URL`.
5. Create the initial Admin using the backend `admin:create` script; never expose the bootstrap password in logs or source control.
6. Verify login, role-based navigation, logout/revocation, authenticated Socket.IO connection, notification delivery and reconnect.
7. Verify consent rejection sends no website tracking events and consent acceptance sends only the allowed event fields.
8. Confirm MongoDB backups, restore procedure, retention indexes and monitoring.
9. Test SIGTERM shutdown and verify the reminder scheduler, Socket.IO and database connection close cleanly.
10. Perform a production smoke test and document rollback steps.

## Operational limitations to address before launch

- Login rate limiting currently uses the process-local memory store. For multiple backend replicas, use a shared rate-limit store or ensure requests are consistently routed.
- The reminder scheduler is process-local. Run a single scheduler instance or introduce a distributed lease/queue before horizontally scaling the backend.
- Configure centralized logs, error reporting, uptime monitoring, alerting and a tested backup/restore process.
- Do not mark the system production-ready until a real deployment and smoke test have succeeded.
