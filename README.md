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
- [Audited implementation status](docs/IMPLEMENTATION-STATUS.md)
- [Folder structure and implementation plan](docs/PROJECT-STRUCTURE-AND-IMPLEMENTATION-PLAN.md)

## Modules

1. Authentication and user management
2. Company and account management
3. Contact and lead management
4. Website activity and visitor tracking
5. Buying intent scoring engine
6. Marketing campaign management
7. Analytics dashboard
8. Task management and notifications

## Roles

- **Admin** — full platform access, user/role administration and system-wide analytics.
- **Sales Manager** — team accounts and leads, assignment, pipeline and team analytics.
- **Sales Representative** — assigned accounts/leads, interactions and follow-up tasks.
- **Marketing Manager** — campaigns, audience targeting and campaign analytics.

All permissions are enforced by the API. Frontend route/menu visibility is not a security boundary.

## Technology

MongoDB Atlas, Node.js, Express, React, Vite, Mongoose, JWT authentication, password hashing, and automated API/UI tests. Socket.IO is part of the target architecture and will be enabled in its implementation milestone; do not assume realtime delivery is available until that milestone is complete.

## Repository structure

- **backend/** — Node.js/Express API, database models, middleware, business modules, jobs, and API tests.
- **client/** — authenticated React workspace and the separate public demo site under `client/demo-site/`.
- **docs/** — architecture, requirements, data model, API and delivery documentation.
- **data/** — non-sensitive development/demo data only.

## Local development

Requirements: Node.js 20+ and MongoDB 7+ (local or Atlas).

1. Copy `backend/.env.example` to `backend/.env` and configure values.
2. Install dependencies from the repository root with `npm install`.
3. Run all three applications with `npm run dev`.
4. Create the first administrator with `npm --workspace backend run admin:create` after setting `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `MONGODB_URI` in the environment.

Never commit real credentials, environment files, or production data.

## Intent scoring

The backend assigns homepage +5, product +10, pricing +20, brochure +15, contact/enquiry +30, and repeat visit +10. Score is capped at 100: Low 0–39, Medium 40–69, High 70–100. Event ingestion requires consent and an idempotency key; scoring is not client-controlled.

## Development status

The repository contains an initial implementation of several modules, but the full platform is not yet complete. Analytics aggregation APIs and authenticated Socket.IO delivery are outstanding, and existing modules require broader integration and authorization tests. Use the [implementation status audit](docs/IMPLEMENTATION-STATUS.md) as the source of truth; modules are marked complete only after their API, UI, validation, authorization and tests are verified.

## Security and privacy

Use bcrypt password hashing, strong production JWT secrets, strict CORS origins, server-side role and ownership checks, request validation, and rate limits. Keep visitor tracking consent-aware and data-minimal. Do not send form contents, credentials, payment information or sensitive data to the tracking endpoint.
