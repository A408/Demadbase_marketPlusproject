# MarketPulse — System Architecture

Product: AI-Powered B2B Sales & Marketing Intelligence Platform  
Version: 1.0  
Architecture: Modular monolith with independently deployed React clients  
Stack: MongoDB, Express, React, Node.js, Socket.IO

## 1. Product objective
MarketPulse helps a B2B software provider identify promising target accounts, understand buying signals, coordinate sales follow-up, run marketing campaigns, and measure pipeline performance. The initial demonstration business is a jewellery ERP software provider.

## 2. System context
```mermaid
flowchart LR
 V[Public visitor] --> DEMO[Public Jewellery ERP demo site]
 S[Sales and Marketing users] --> APP[MarketPulse React workspace]
 A[Administrator] --> APP
 DEMO -->|consented activity| API[Express REST API]
 APP -->|HTTPS JSON| API
 API <-->|events| WS[Socket.IO]
 API <--> DB[(MongoDB Atlas)]
 API --> MAIL[Email provider optional]
```
The public demo site and authenticated workspace are separate React applications. The demo site sends minimal activity events to the backend. The workspace consumes protected REST endpoints and authenticated Socket.IO rooms.

## 3. Deployment architecture
- client/: React + Vite authenticated application; deploy independently from the backend.
- demo-site/: lightweight public jewellery ERP marketing/demo site, deployed separately.
- backend/: Node.js + Express API and Socket.IO server, deployed to a persistent Node host.
- database: MongoDB Atlas.
- source control: GitHub feature branches and pull requests.
- quality: Vitest/React Testing Library for UI, Node test runner + Supertest for API, ESLint.
A persistent Node host is required for Socket.IO. Do not assume serverless functions maintain long-lived websocket connections.

## 4. Backend module boundaries
The backend is a modular monolith. Each module owns routes, controllers, services, validation, and persistence models where appropriate. Modules communicate through services/events rather than importing controllers from each other.

| Module | Responsibilities |
|---|---|
| Auth & Users | Login, logout, password hashing, JWT issuance, user lifecycle, role checks |
| Companies & Accounts | Account profiles, industry, size, domain, location, owner, lifecycle |
| Contacts | People linked to companies, role, email, phone, consent and source |
| Leads & Pipeline | Lead status, assignment, qualification, notes, conversion and loss reason |
| Activity Tracking | Public demo events, event deduplication, visitor/session association |
| Intent Engine | Score events, recalculate account intent, assign Low/Medium/High band |
| Campaigns | Campaign lifecycle, audience rules, account membership and results |
| Tasks | Assignment, due dates, status, reminders and completion |
| Notifications | In-app notifications for intent, assignment, status and reminders |
| Analytics | Aggregated account, funnel, campaign and activity metrics |

## 5. Roles and authorization
- Admin: all workspace data, user/role management, configuration and global analytics.
- Sales Manager: team accounts/leads, assignment, pipeline and team analytics.
- Sales Representative: only assigned accounts/leads, interactions, notes and own tasks.
- Marketing Manager: campaigns, audience targeting and campaign analytics.
Authorization is enforced on the server for every protected operation. Hiding a frontend menu is not authorization. Record-level checks must ensure sales representatives cannot access unassigned accounts or leads. Public registration must never allow a caller to choose Admin; initial admin provisioning is an explicit environment/CLI operation.

## 6. Core data model
- users: name, normalized email, passwordHash, role, active, managerId, timestamps.
- companies: name, domain, industry, employeeRange, location, website, ownerId, intentScore, intentBand, lifecycle, timestamps.
- contacts: companyId, firstName, lastName, title, email, phone, consent, source.
- leads: companyId, contactId, ownerId, status, source, value, notes, convertedAt, lostReason.
- activities: companyId, contactId, visitorId, sessionId, eventType, pagePath, occurredAt, idempotencyKey, metadata.
- campaigns: name, channel, status, startAt, endAt, budget, audienceRules, createdBy.
- campaignAccounts: campaignId, companyId, status, attributedAt, result.
- tasks: title, description, ownerId, assignedBy, companyId, leadId, dueAt, status, completedAt.
- notifications: userId, type, title, body, resourceType, resourceId, readAt, createdAt.
Use ObjectId references, indexes on normalized email/domain/status/owner/date, unique idempotency keys for tracked events, and TTL only for short-lived anonymous visitor/session records if retention policy requires it. Avoid storing sensitive personal data not required for the workflow.

## 7. Intent scoring rules
| Event | Points |
|---|---:|
| Homepage view | +5 |
| Product page view | +10 |
| Pricing page view | +20 |
| Brochure download | +15 |
| Contact/enquiry submission | +30 |
| Repeat visit | +10 |
Score is capped at 100. Bands: Low 0–39, Medium 40–69, High 70–100. Scoring runs only on the server. A unique event idempotency key prevents duplicate scoring. Store event history so scores can be audited and recalculated. Repeat visit must be evaluated server-side against prior activity, not trusted from a browser-supplied flag.

## 8. Lead and task lifecycles
Lead statuses: New, Contacted, Qualified, Proposal, Negotiation, Converted; Lost can be reached from any open stage. Validate transitions in the service layer and record status history.
Task statuses: Pending, In Progress, Completed, Overdue. Overdue is derived from dueAt and incomplete status; scheduled jobs or query-time derivation must not silently overwrite task history.

## 9. API conventions
Base path: /api/v1. JSON requests and responses. Consistent errors:
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [] } }.
Initial route groups:
- /auth/register, /auth/login, /auth/me, /auth/logout
- /users
- /companies, /companies/:id/activities
- /contacts
- /leads, /leads/:id/status
- /tracking/events (public, rate-limited, schema-limited)
- /campaigns, /campaigns/:id/accounts
- /tasks
- /notifications
- /analytics/overview, /analytics/pipeline, /analytics/campaigns
Use pagination, filtering, sorting allowlists, request validation, and explicit field selection. Never expose passwordHash or internal tokens.

## 10. Realtime events
Socket.IO rooms are joined only after authentication and authorization. Events include notification:new, lead:assigned, lead:status-changed, intent:high, task:reminder. Clients may not choose arbitrary user/team rooms. REST remains the source of truth; websocket events are hints to refresh data.

## 11. Security, privacy and reliability
- Hash passwords with bcrypt or Argon2; never store plaintext.
- Use short-lived JWT access tokens and a secure refresh strategy; store secrets in host environment variables.
- Validate inputs; use Helmet, strict CORS allowlist, rate limits and safe error handling.
- Enforce role and record ownership in backend services.
- Keep public tracking payloads small; do not collect raw form contents, credentials, payment data or sensitive categories.
- Use consent-aware tracking, a clear privacy notice, retention policy and deletion process.
- Deduplicate tracking events; make score updates atomic.
- Add database indexes, health/readiness endpoints, structured logs and backups.
- Never commit .env, production data, credentials or personal customer exports.

## 12. Repository layout
```text
.
├── backend/               # Express API and Socket.IO server
├── client/                # Authenticated React application
├── demo-site/              # Public jewellery ERP demo site
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── modules/{auth,users,companies,contacts,leads,activities,intent,campaigns,tasks,notifications,analytics}/
│   │   ├── sockets/
│   │   ├── utils/
│   │   └── app.js
│   └── tests/
├── docs/                   # HLD, LLD, ERD, API and security docs
└── .github/                # CI workflows and templates
```

## 13. Delivery phases
1. Architecture & foundation: docs, monorepo layout, Express health endpoint, Mongo connection, environment validation, React app shells, lint/test/CI.
2. Identity: user model, login, password hashing, token middleware, RBAC, seeded first admin.
3. CRM core: companies, contacts, leads, ownership and pipeline history.
4. Tracking & intent: public demo, event validation, dedupe, scoring and high-intent alerts.
5. Marketing: campaigns, audience selection, account membership and results.
6. Productivity: tasks, reminders and notifications; Socket.IO.
7. Analytics: server-side aggregates and dashboards.
8. Hardening & release: tests, audit, privacy controls, deployment and demo data.

## 14. Acceptance criteria
The system is not complete until all eight modules have working APIs, UI flows, authorization tests, validation, and documented setup. Dashboard values must come from database aggregates rather than hardcoded figures. Intent scores must be explainable and reproducible. Public demo activity must never grant access to workspace data.
