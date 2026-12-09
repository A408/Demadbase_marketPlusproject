# MarketPulse API

## Setup
From the repository root, copy server/.env.example to server/.env and configure MONGODB_URI and a random JWT_ACCESS_SECRET (minimum 32 characters).

Install dependencies with npm install, then run npm run dev:server.

- GET /api/v1/health — process health
- GET /api/v1/ready — MongoDB readiness

The API intentionally starts only after MongoDB connects. Feature modules are added in subsequent implementation milestones.
