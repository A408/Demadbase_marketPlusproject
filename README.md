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
- [AI Copilot setup, data boundaries and API](docs/AI-COPILOT.md)
- [Implementation roadmap](docs/IMPLEMENTATION-ROADMAP.md)
- [Production deployment runbook](docs/PRODUCTION-DEPLOYMENT.md)
- [Audited implementation status](docs/IMPLEMENTATION-STATUS.md)

## Repository structure

- **backend/** — Express API, configuration, middleware, feature modules, realtime infrastructure, tests and scripts.
- **client/** — React/Vite application, authentication, shared components, feature pages and API services.
- **demo-site/** — separate public jewellery ERP demonstration website with consent-aware activity tracking.
- **docs/** — architecture, requirements, data model, API and delivery documentation.
- **.github/** — CI workflows and repository automation.

The root npm workspaces are `backend`, `client`, and `demo-site`. These are the only application workspaces; the obsolete `server/` and `workspace/` trees were removed after the repository, CI, deployment and documentation audit. Their Git history is preserved.

## Modules and roles

Modules: authentication/users, companies, contacts, leads, website activities, buying intent, campaigns, tasks, notifications/realtime delivery, analytics and AI Copilot.

Roles: Admin, Sales Manager, Sales Representative and Marketing Manager. All permissions must be enforced by the API; frontend route guards and hidden buttons are not security boundaries.

## Technology

MongoDB, Node.js, Express, React, Vite, Mongoose, JWT authentication, bcrypt password hashing, Zod validation and Socket.IO for authenticated private notification delivery. The AI Copilot calls an OpenAI-compatible provider from the backend using Node's built-in fetch.

## Local development

Requirements: Node.js 22 and MongoDB 7+ (local, Docker, or Atlas).

1. Copy `backend/.env.example` to `backend/.env` and configure values.
2. Start MongoDB with `npm run db:up` (Docker Desktop), start your local MongoDB service, or configure Atlas. See [Local MongoDB setup](docs/LOCAL-MONGODB-SETUP.md).\n3. Install the exact dependency tree from the repository root: `npm ci`.
4. Run all three applications: `npm run dev`.
4. Create the first administrator with `npm --workspace backend run admin:create` after setting `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `MONGODB_URI`.
5. To enable AI locally, set `AI_API_KEY` in `backend/.env`. The default endpoint is Groq; keep the key server-side and never use a `VITE_` prefix.

Useful root scripts:

- `npm run dev:backend`
- `npm run dev:client`
- `npm run dev:demo`
- `npm run db:up` / `npm run db:down`
- `npm test`
- `npm run build`

## AI Copilot

The authenticated AI Copilot is available to all four roles through the **AI Copilot** workspace page and `POST /api/v1/ai/ask`. It provides read-only answers grounded in role-scoped MongoDB aggregates and a limited list of high-intent accounts. It does not mutate CRM records or receive contact details, credentials, notes or session tokens. Configure `AI_API_KEY` in the backend environment to enable model requests. The default provider is Groq (`https://api.groq.com/openai/v1`, model `llama-3.3-70b-versatile`); the legacy Gateway key remains a fallback if the direct key is absent. See [AI Copilot documentation](docs/AI-COPILOT.md).

## Intent scoring

The backend assigns homepage +5, product +10, pricing +20, brochure +15, contact/enquiry +30 and repeat visit +10. Score is capped at 100: Low 0–39, Medium 40–69, High 70–100. Score calculation is server-side. Event ingestion requires consent and an idempotency key.

## Development status

Core feature implementations for the main business modules are present on `main`. The AI Copilot is available as a role-scoped, read-only workspace feature. Live inference requires a provider API key configured only in the backend environment.

The core modules, MongoDB-backed integration tests, React component tests and Playwright browser tests are implemented and run in CI. The latest audited dependency lockfile has zero reported vulnerabilities. Production deployment is configured separately; see the production deployment runbook for current hosting, secret, monitoring and rollback requirements. Multi-instance scheduling/rate limiting, centralized observability, backups and rollback procedures also need operational verification. See [implementation status](docs/IMPLEMENTATION-STATUS.md) and the [production deployment runbook](docs/PRODUCTION-DEPLOYMENT.md).

## Security and privacy

Production startup requires an explicit managed MongoDB URI, a non-development JWT secret and exact HTTPS CORS origins. Use server-side role/team/record ownership checks, request validation and rate limits. Keep visitor tracking consent-aware and data-minimal. Do not send form contents, credentials, payment information or sensitive data to the tracking endpoint. Never commit real credentials, environment files or production data. AI provider credentials must remain in the backend host's secret manager.

## End-to-end browser tests

The Playwright suite verifies the real login, protected workspace navigation and logout journey against the backend and MongoDB.

Requirements: Node.js 22, MongoDB 7+ running locally, and the repository dependencies installed with `npm ci`.

Run:

```bash
npm run test:e2e
```

The runner creates a disposable E2E administrator using the local-only defaults in `scripts/run-e2e.mjs`, starts the API and Vite client, installs Chromium if needed, and executes the browser suite. Override `MONGODB_URI`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `JWT_ACCESS_SECRET` when running in a dedicated test environment. Never reuse production credentials or a production database.
