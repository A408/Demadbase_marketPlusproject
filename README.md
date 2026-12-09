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

## Repository structure

- **backend/** — Express API, configuration, middleware, feature modules, realtime infrastructure, tests and scripts.
- **client/** — React/Vite application, authentication, shared components, feature pages and API services.
- **demo-site/** — separate public jewellery ERP demonstration website with consent-aware activity tracking.
- **docs/** — architecture, requirements, data model, API and delivery documentation.
- **.github/** — CI workflows and repository automation.

## Modules and roles

Modules: authentication/users, companies, contacts, leads, website activities, buying intent, campaigns, tasks, notifications and analytics.

Roles: Admin, Sales Manager, Sales Representative and Marketing Manager. All permissions must be enforced by the API; frontend route/menu visibility is not a security boundary.

## Technology

MongoDB Atlas, Node.js, Express, React, Vite, Mongoose, JWT authentication, password hashing and automated API/UI tests. Socket.IO is part of the target architecture and will be enabled in its implementation milestone; do not assume realtime delivery is available until that milestone is complete.

## Local development

Requirements: Node.js 20+ and MongoDB 7+ (local or Atlas).

1. Copy `backend/.env.example` to `backend/.env` and configure values.
2. Install dependencies from the repository root: `npm install`.
3. Run all three applications: `npm run dev`.
4. Create the first administrator with `npm --workspace backend run admin:create` after setting `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `MONGODB_URI`.

Root scripts: `npm run dev:backend`, `npm run dev:client`, `npm run dev:demo`, `npm test` and `npm run build`.

## Intent scoring

The backend assigns homepage +5, product +10, pricing +20, brochure +15, contact/enquiry +30 and repeat visit +10. Score is capped at 100: Low 0–39, Medium 40–69, High 70–100. Event ingestion requires consent and an idempotency key; scoring is not client-controlled.

## Development status

The repository contains an initial implementation of several modules, but the full platform is not yet complete. Analytics aggregation APIs and authenticated Socket.IO delivery remain implementation work, and existing modules require broader integration and authorization tests. Use [implementation status](docs/IMPLEMENTATION-STATUS.md) as the source of truth.

## Security and privacy

Use bcrypt password hashing, strong production JWT secrets, strict CORS origins, server-side role and ownership checks, request validation and rate limits. Keep visitor tracking consent-aware and data-minimal. Do not send form contents, credentials, payment information or sensitive data to the tracking endpoint. Never commit real credentials, environment files or production data.
