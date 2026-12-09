# MarketPulse

**AI-Powered B2B Sales & Marketing Intelligence Platform**

MarketPulse is a B2B account intelligence and revenue operations workspace. It helps sales and marketing teams identify target companies, manage contacts and leads, understand buying intent from consent-aware website activity, coordinate campaigns, and track pipeline performance.

Initial demonstration scenario: a jewellery ERP software provider. MarketPulse is a reusable B2B platform, not a jewellery storefront.

## Architecture
The system uses a modular-monolith Node.js/Express API with MongoDB, an authenticated React workspace, a separate public demo website, and Socket.IO for authorized realtime updates.

See [complete system architecture](docs/MARKETPULSE-ARCHITECTURE.md), [delivery plan](docs/IMPLEMENTATION-ROADMAP.md), [API contract](docs/API-CONTRACT.md), and [ERD](docs/ERD.md).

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
- Admin — system-wide access and user management
- Sales Manager — team accounts, leads, assignments and analytics
- Sales Representative — assigned accounts/leads, interactions and tasks
- Marketing Manager — campaigns, audiences and campaign analytics

All permissions are enforced by the API. Frontend route/menu visibility is not a security boundary.

## Technology
MongoDB Atlas, Node.js, Express, React, Vite, Socket.IO, JWT authentication, password hashing, automated API/UI tests.

## Repository structure
server/ — Express API and business modules  
workspace/ — authenticated React application  
demo-site/ — public jewellery ERP demo website  
docs/ — architecture, requirements, data model and API documentation

## Local development
Requirements: Node.js 20+ and MongoDB 7+ (local or Atlas).

1. Copy server/.env.example to server/.env and configure values.
2. Install dependencies with npm install.
3. Run npm run dev from the repository root.

Never commit real credentials or production data.

## Intent scoring
Homepage +5; product page +10; pricing page +20; brochure download +15; contact/enquiry +30; repeat visit +10. Score is capped at 100: Low 0–39, Medium 40–69, High 70–100. The server owns scoring and deduplicates event submissions.

## Development status
Architecture baseline and foundation are being delivered incrementally. A module is complete only after its backend, frontend, validation, authorization and tests are implemented. See docs/IMPLEMENTATION-ROADMAP.md.

## Security
Use consent-aware, minimal website tracking. Do not send passwords, payment information, raw enquiry contents or sensitive data to the tracking endpoint. Configure strong secrets and exact CORS origins before deployment.
