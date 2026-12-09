# MarketPulse

**AI-Powered B2B Sales & Marketing Intelligence Platform**

MarketPulse is a B2B account intelligence and revenue operations workspace. It helps sales and marketing teams identify target companies, manage contacts and leads, understand buying intent from consent-aware website activity, coordinate campaigns, and track pipeline performance.

Initial demonstration scenario: a jewellery ERP software provider. MarketPulse is a reusable B2B platform, not a jewellery storefront.

## Architecture and project documentation

- [Complete module-wise High-Level Design](docs/HLD-All-Modules.md)
- [System architecture and deployment view](docs/MARKETPULSE-ARCHITECTURE.md)
- [Requirements](docs/REQUIREMENTS.md)
- [Low-Level Design](docs/LLD.md)
- [ER diagram](docs/ER-Diagram.md)
- [API documentation](docs/API-Documentation.md)
- [Implementation roadmap](docs/IMPLEMENTATION-ROADMAP.md)
- [Implementation status](docs/IMPLEMENTATION-STATUS.md)
- [Local MongoDB setup and troubleshooting](docs/LOCAL-MONGODB-SETUP.md)
- [Production deployment runbook](docs/PRODUCTION-DEPLOYMENT.md)

## Repository structure

- **backend/** — Express API, configuration, middleware, feature modules, realtime infrastructure, tests and scripts.
- **client/** — React/Vite application, authentication, shared components, feature pages and API services.
- **demo-site/** — separate public jewellery ERP demonstration website with consent-aware activity tracking.
- **docs/** — architecture, requirements, data model, API and delivery documentation.
- **.github/** — CI workflows and repository automation.

The root npm workspaces are `backend`, `client`, and `demo-site`. These are the only application workspaces.

## Modules and roles

Modules: authentication/users, companies, contacts, leads, website activities, buying intent, campaigns, tasks, notifications/realtime delivery and analytics.

Roles: Admin, Sales Manager, Sales Representative and Marketing Manager. All permissions must be enforced by the API; frontend route guards and hidden buttons are not security boundaries.

## Technology

MongoDB, Node.js, Express, React, Vite, Mongoose, JWT authentication, bcrypt password hashing, Zod validation and Socket.IO for authenticated private notification delivery.

## Local development

Requirements: Node.js 22 and either Docker Desktop or MongoDB 7+ (local or Atlas).

1. Copy `backend/.env.example` to `backend/.env` and configure values.
2. Start MongoDB. With Docker Desktop running, use `npm run db:up` from the repository root. Alternatively, start your local MongoDB service or configure an Atlas URI. See [Local MongoDB setup](docs/LOCAL-MONGODB-SETUP.md).
3. Install the exact dependency tree from the repository root: `npm ci`.
4. Run all three applications: `npm run dev`.
5. Create the first administrator with `npm --workspace backend run admin:create` after setting `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `MONGODB_URI`.

Useful root scripts:

- `npm run dev:backend`
- `npm run dev:client`
- `npm run dev:demo`
- `npm run db:up` / `npm run db:down`
- `npm test`
- `npm run build`

## Intent scoring

The backend assigns homepage +5, product +10, pricing +20, brochure +15, contact/enquiry +30 and repeat visit +10. Score is capped at 100: Low 0–39, Medium 40–69, High 70–100. Score calculation is server-side. Event ingestion requires consent and an idempotency key.

## Development status

Core feature implementations for the main business modules are present on `main`, including persisted authentication sessions, CRM workflows, consent-aware activity tracking, intent scoring, campaigns, tasks, realtime notifications and role-scoped analytics.

The core modules, MongoDB-backed integration tests, React component tests and Playwright browser tests are implemented and run in CI. The latest audited dependency lockfile has zero reported vulnerabilities. The platform is **not yet production-ready**: no production deployment has been created or smoke-tested, and multi-instance scheduling/rate limiting, centralized observability, backups and rollback procedures still need operational verification. See [implementation status](docs/IMPLEMENTATION-STATUS.md) and the [production deployment runbook](docs/PRODUCTION-DEPLOYMENT.md).

## Security and privacy

Production startup requires an explicit managed MongoDB URI, a non-development JWT secret and exact HTTPS CORS origins. Use server-side role/team/record ownership checks, request validation and rate limits. Keep visitor tracking consent-aware and data-minimal. Do not send form contents, credentials, payment information or sensitive data to the tracking endpoint. Never commit real credentials, environment files or production data.

## End-to-end browser tests

The Playwright suite verifies the real login, protected workspace navigation and logout journey against the backend and MongoDB.

Requirements: Node.js 22, MongoDB 7+ running locally, and the repository dependencies installed with `npm ci`.

Run:

```bash
npm run test:e2e
```

The runner creates a disposable E2E administrator using the local-only defaults in `scripts/run-e2e.mjs`, starts the API and Vite client, installs Chromium if needed, and executes the browser suite. Override `MONGODB_URI`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `JWT_ACCESS_SECRET` when running in a dedicated test environment. Never reuse production credentials or a production database.
