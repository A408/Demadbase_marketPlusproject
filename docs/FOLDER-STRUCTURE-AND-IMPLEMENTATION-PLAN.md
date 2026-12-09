# MarketPulse — Master Implementation Plan

**Product:** AI-Powered B2B Sales & Marketing Intelligence Platform  
**Architecture:** MERN modular monolith with a separate public demo site  
**Repository workflow:** feature branch → implementation → tests → pull request → CI → merge

This is the source-of-truth implementation plan. It defines the target repository layout, module boundaries, build sequence, business rules, quality gates, and release criteria. The plan is intentionally incremental: finish and validate each phase before beginning dependent work.

---

## 1. Product scope

MarketPulse is a B2B account intelligence and revenue operations workspace. It helps sales and marketing teams understand target companies, capture website engagement, prioritize accounts using buying-intent signals, manage campaigns and follow-ups, and measure pipeline performance.

The Jewellery ERP website is a **demonstration customer website** used to generate consent-aware visitor activity. MarketPulse is not a jewellery ecommerce storefront.

### Core user roles

| Role | Main permissions |
|---|---|
| Admin | Full system access, user/role management, global analytics and configuration |
| Sales Manager | Team companies, contacts and leads; assign leads; team pipeline and analytics |
| Sales Representative | Assigned accounts and leads; log interactions; manage own follow-up tasks |
| Marketing Manager | Campaigns, audience targeting, campaign-account membership and campaign analytics |

All permissions must be enforced by the backend. Frontend route guards and hidden buttons improve usability but are not security controls.

---

## 2. Target repository structure

The current working repository has used `server/` for the API and `workspace/` for the React workspace. The target naming is `backend/` and `client/`. Perform the physical migration only in Phase 0 after inventorying every path reference.

```text
MarketPulse/
├── backend/                           # Express API and business logic
│   ├── src/
│   │   ├── config/                    # database, environment, app configuration
│   │   ├── middleware/                # authentication, RBAC, validation, errors
│   │   ├── modules/
│   │   │   ├── auth/                  # login, logout, sessions, password, profile
│   │   │   ├── users/                 # user administration and role management
│   │   │   ├── companies/              # account/company records and ownership
│   │   │   ├── contacts/              # people associated with companies
│   │   │   ├── leads/                 # lead pipeline, assignment, stage history
│   │   │   ├── activities/            # website and manually logged activity
│   │   │   ├── intent/                # score rules, score history, priority bands
│   │   │   ├── campaigns/             # campaigns, audiences, account membership
│   │   │   ├── tasks/                 # follow-ups, due dates and reminders
│   │   │   ├── notifications/         # persisted notifications and read state
│   │   │   └── analytics/             # role-scoped reporting and aggregations
│   │   ├── realtime/                  # Socket.IO gateway and authorized rooms
│   │   ├── utils/                     # shared helpers and response utilities
│   │   ├── app.js                     # Express app composition
│   │   └── index.js                   # HTTP and Socket.IO server entry point
│   ├── tests/                         # API integration and cross-module tests
│   ├── scripts/                       # admin bootstrap, seed and maintenance scripts
│   ├── .env.example
│   ├── package.json
│   └── README.md
│
├── client/                            # React + Vite authenticated workspace
│   ├── public/
│   ├── src/
│   │   ├── app/                       # router, providers, shell and navigation
│   │   ├── auth/                      # login, auth context and route guards
│   │   ├── components/                # shared UI components
│   │   ├── features/
│   │   │   ├── dashboard/
│   │   │   ├── accounts/
│   │   │   ├── contacts/
│   │   │   ├── leads/
│   │   │   ├── intent/
│   │   │   ├── campaigns/
│   │   │   ├── tasks/
│   │   │   ├── notifications/
│   │   │   └── users/
│   │   ├── services/                  # typed/central API and Socket.IO clients
│   │   ├── hooks/
│   │   ├── styles/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── README.md
│
├── demo-site/                         # independent public Jewellery ERP demo
│   ├── src/
│   ├── public/
│   ├── .env.example
│   └── README.md
├── docs/                              # requirements, HLD, LLD, ERD, API and plans
├── .github/workflows/                 # CI workflows
├── package.json                       # root scripts/workspace orchestration
├── package-lock.json
├── .gitignore
└── README.md
```

### Backend module internal convention

Each backend module should keep its responsibilities together, using only the files it needs:

```text
modules/<module-name>/
├── <module>.model.js
├── <module>.routes.js
├── <module>.controller.js
├── <module>.service.js
├── <module>.validation.js
└── <module>.test.js
```

- **Routes:** URL and middleware wiring only.
- **Controller:** HTTP request/response mapping.
- **Service:** business rules and orchestration.
- **Model:** Mongoose schema and indexes.
- **Validation:** request payload/query validation.
- **Tests:** module rules and API behavior.

Do not create empty files or force this exact file set where a module does not need every layer.

### Migration safety

- Do not create duplicate copies of `server/` or `workspace/` source.
- Update imports, scripts, CI paths, Docker/config files if present, environment examples, README commands, and deployment root directories together.
- Preserve the separate `demo-site/` deployment.
- Run install, lint (if configured), tests, and production builds after migration.
- If a deployment platform is configured to use the old root directory, update it in the same migration change or document the required dashboard change.

---

## 3. Data model and relationships

Use MongoDB/Mongoose collections with explicit references, indexes, timestamps, and validation.

| Collection | Purpose | Important relationships |
|---|---|---|
| Users | Login identity, role, active state | Owner/assignee of CRM records and tasks |
| AuthSessions | Revocable login sessions with expiry | Belongs to a User |
| Companies | B2B accounts and account attributes | Has Contacts, Leads, Activities, Campaign memberships |
| Contacts | People at target companies | Belongs to a Company; may be linked to Leads |
| Leads | Sales opportunities and pipeline state | References Company, Contact, owner and assignment history |
| Activities | Website and manually logged events | References Company/Contact/Lead when association is known |
| IntentScoreHistory | Auditable score changes and reasons | References Company and source Activity |
| Campaigns | Marketing initiatives and lifecycle | Has CampaignAccounts |
| CampaignAccounts | Campaign-to-company membership and outcomes | References Campaign and Company |
| Tasks | Follow-up work and due dates | References assignee, creator and optional Company/Lead |
| Notifications | User-specific alerts and read state | References recipient and optional source record |

### Data integrity requirements

- Add indexes for frequently filtered fields, unique identifiers, session expiry, event idempotency, and common dashboard date ranges.
- Use references consistently and validate referenced records before writes.
- Define deletion behavior. Prefer archive/deactivate for business records where history must be retained.
- Store timestamps in UTC and format them for the user's locale in the client.
- Avoid storing derived metrics as authoritative data unless there is a clear update/reconciliation strategy.

---

## 4. Implementation roadmap

## Phase 0 — Repository foundation and directory migration

**Branch:** `chore/marketpulse-project-foundation`

Tasks:
1. Audit current repository tree, scripts, dependencies, environment variables, and deployment configuration.
2. Rename `server/` to `backend/` and `workspace/` to `client/` using a true move, not a copy.
3. Update all imports, package scripts, CI workflow paths, README instructions, and deployment root settings.
4. Add or verify root-level scripts for installing dependencies, running backend/client/demo, tests, and builds.
5. Add safe `.env.example` files without real credentials.
6. Verify `demo-site/` still builds and sends events to the configured API URL.

Acceptance criteria:
- No duplicate old/new source directories.
- Backend, client, and demo site start/build independently.
- CI runs successfully on the new paths.
- Setup instructions work from a clean clone.

## Phase 1 — Authentication and session security

**Branch:** `feat/auth-session-security`

Tasks:
1. Validate login credentials and hash passwords using bcrypt.
2. Issue short-lived JWTs with explicit issuer, audience, algorithm, expiry and unique token/session identifier.
3. Persist session identifiers in an AuthSessions collection with TTL expiry.
4. Verify JWT signature and claims, active user state, and persisted session in authentication middleware.
5. Implement logout by revoking the current persisted session.
6. Implement password change by verifying the current password, hashing the new password, and revoking all existing sessions.
7. Implement authenticated profile retrieval and profile update.
8. Add server-side role middleware and ownership authorization helpers.
9. Ensure Admin bootstrap is performed through a protected one-time script or documented secure process; never expose public Admin self-registration.

Acceptance criteria:
- Invalid, expired, revoked, or malformed sessions are rejected.
- Deactivated users cannot continue using existing tokens.
- Password change invalidates existing sessions.
- Role and ownership checks are tested at API level.

## Phase 2 — User administration

**Branch:** `feat/user-management`

Tasks:
1. Admin can create users with allowed roles.
2. Admin can list, search, filter, update, deactivate and reactivate users.
3. Prevent unauthorized privilege escalation.
4. Define behavior when a user is deactivated or their role changes; revoke sessions where appropriate.
5. Add user management UI with validation and confirmation for sensitive actions.

Acceptance criteria:
- Only authorized Admin actions can manage users and roles.
- Password hashes and session secrets are never returned by APIs.
- Role changes take effect on subsequent authorized requests.

## Phase 3 — Company/account management

**Branch:** `feat/company-management`

Tasks:
1. Implement company create, detail, update, archive and paginated list.
2. Add search and filters for industry, location, owner, status and intent band where supported.
3. Define account ownership and team visibility rules.
4. Restrict Sales Representatives to permitted assigned/owned accounts; allow Sales Managers team scope; Admin global scope.
5. Add account detail view with summary and related-record navigation.

Acceptance criteria:
- CRUD, validation, pagination and access-control tests pass.
- Users cannot access or modify accounts outside their scope.

## Phase 4 — Contact management

**Branch:** `feat/contact-management`

Tasks:
1. Implement contact create, detail, update, archive and paginated list.
2. Associate contacts with valid companies.
3. Support search by name, email, title and company.
4. Validate email and prevent invalid duplicate records according to the chosen uniqueness policy.
5. Show related company, leads, and activity history where available.

Acceptance criteria:
- Contact access follows company visibility.
- Invalid or inaccessible company references are rejected.
- Contact CRUD and relationship tests pass.

## Phase 5 — Lead pipeline and sales workflow

**Branch:** `feat/lead-pipeline`

Tasks:
1. Create leads linked to valid companies and optional contacts.
2. Implement listing, filtering, search, detail and update.
3. Implement assignment and reassignment rules for Admin and Sales Managers.
4. Track owner, assignee, source, priority, value and timestamps.
5. Validate stage transitions and persist stage history.
6. Support conversion and loss reasons.
7. Add lead detail/timeline and pipeline UI.

Lead stages:
`New → Contacted → Qualified → Proposal → Negotiation → Converted | Lost`

Acceptance criteria:
- Invalid stage transitions are rejected.
- Assignment is authorized and auditable.
- Lead history is preserved.
- Pipeline counts and filters match stored records.

## Phase 6 — Website activity and visitor tracking

**Branch:** `feat/website-activity-tracking`

Tasks:
1. Define a versioned event contract for page views, brochure downloads, enquiries and repeat visits.
2. Require consent before non-essential visitor tracking.
3. Add a public, rate-limited event ingestion endpoint with strict validation.
4. Add idempotency keys/event IDs and unique indexes to prevent duplicate ingestion.
5. Associate events with known companies only through a documented, privacy-aware matching strategy; do not pretend an anonymous visitor is a known person.
6. Store source, timestamp, page category, visitor/session pseudonymous identifier and consent metadata as appropriate.
7. Add authenticated activity timeline APIs for company, contact and lead views.
8. Update the demo site consent UI and event producer.

Acceptance criteria:
- Events without required consent are not tracked.
- Duplicate event submissions are safely ignored.
- Public ingestion is rate-limited and validates payloads.
- Internal activity reads require authorization.

## Phase 7 — Buying intent scoring engine

**Branch:** `feat/buying-intent-engine`

Scoring rules (server-side only):

| Event | Points |
|---|---:|
| Homepage visit | +5 |
| Product page visit | +10 |
| Pricing page visit | +20 |
| Brochure download | +15 |
| Contact/enquiry | +30 |
| Repeat visit | +10 |

Rules:
- Score is capped at 100 and cannot fall below 0.
- Low: 0–39; Medium: 40–69; High: 70–100.
- A duplicate event must never score twice.
- Define repeat-visit semantics precisely (for example, distinct visit/session window) and document them.
- Keep scoring rules in backend services/configuration; ignore any score submitted by the browser.
- Store score history/reason so users can understand why an account is prioritized.
- Make updates concurrency-safe using atomic updates or a transaction/ledger strategy.
- Generate a notification when an account enters the High band, with duplicate-alert protection.

Acceptance criteria:
- Unit tests cover every event weight, score cap, score band and repeat-visit rule.
- Integration tests cover duplicate events and concurrent event processing.
- Client cannot directly set an account's intent score.

## Phase 8 — Campaign management

**Branch:** `feat/campaign-management`

Tasks:
1. Implement campaign create, detail, update, archive and lifecycle transitions.
2. Support campaign type, channel, dates, budget, owner and status.
3. Add target-account membership through CampaignAccounts.
4. Add audience filters/preview using permitted company attributes and intent bands.
5. Track campaign-account outcomes and relevant engagement events.
6. Add campaign summary and performance endpoints.
7. Build campaign list, detail, audience preview and reporting UI.

Acceptance criteria:
- Only Marketing Manager/Admin can manage campaigns unless explicitly granted another permission.
- Audience preview matches the actual selection criteria.
- Campaign metrics have documented definitions and date ranges.

## Phase 9 — Task and follow-up management

**Branch:** `feat/task-management`

Tasks:
1. Create, view, update, complete and cancel tasks.
2. Link tasks optionally to a company, contact or lead.
3. Support assignee, creator, due date, priority, description and status.
4. Enforce assignment and visibility permissions.
5. Derive overdue state from due date and completion state; do not let clients forge it.
6. Implement reminder processing that is safe to run repeatedly.
7. Add task list, filters, detail and dashboard widgets.

Task states:
- Pending
- In Progress
- Completed
- Overdue (derived when a non-completed task passes its due date)

Acceptance criteria:
- Users cannot modify tasks outside their permission scope.
- Reminder jobs do not create duplicate notifications.
- Due-date and status edge cases are tested.

## Phase 10 — Notifications and real-time updates

**Branch:** `feat/realtime-notifications`

Tasks:
1. Persist notifications for high-intent changes, lead assignment/status, task reminders and campaign milestones.
2. Implement list, unread count, mark-one-read and mark-all-read APIs.
3. Add Socket.IO to the persistent backend HTTP server.
4. Authenticate socket connections using the same session/user authorization rules.
5. Join users only to authorized private rooms; never trust a client-supplied user ID as room authorization.
6. Emit events after successful database writes.
7. Add reconnect behavior and fetch persisted notifications after reconnect.
8. Build notification center and unread indicators.

Acceptance criteria:
- Unauthorized sockets cannot subscribe to another user's notifications.
- Notifications survive disconnect/reconnect.
- Repeated jobs/events do not create duplicate alerts.

## Phase 11 — Analytics and reporting

**Branch:** `feat/analytics-dashboard`

Tasks:
1. Define metric formulas, access scope, filters and time windows before implementing charts.
2. Build aggregation endpoints for account, contact, lead, pipeline, intent, campaign and task metrics.
3. Enforce role-scoped aggregation: Admin global, Sales Manager team, Sales Representative permitted records, Marketing Manager campaign scope.
4. Add date range and relevant segment filters.
5. Build KPI cards, lead funnel, pipeline breakdown, intent distribution, campaign performance and task summaries.
6. Include loading, empty, error and partial-data states.
7. Validate aggregate results against seeded fixture data.

Acceptance criteria:
- Dashboard values reconcile with underlying records.
- Users cannot infer data outside their role scope.
- Large aggregations use appropriate indexes and bounded date ranges.

## Phase 12 — End-to-end integration

**Branch:** `test/marketpulse-end-to-end`

Test the complete business journey:

1. Admin provisions users and roles.
2. Sales team creates companies and contacts.
3. A lead is created, assigned and advanced through its pipeline.
4. A visitor grants consent on the demo site and produces website events.
5. Activity events update server-calculated intent score.
6. High-intent account notification is created.
7. Marketing Manager creates a campaign and targets eligible accounts.
8. Sales Representative receives a follow-up task and completes it.
9. Dashboard reflects the activity, intent, campaign and pipeline data.

Acceptance criteria:
- Critical flows pass in automated integration/E2E tests.
- Role and ownership matrix is tested for every protected module.
- Failure, retry, duplicate submission and empty-state behavior are covered.

## Phase 13 — Production readiness and release

**Branch:** `chore/marketpulse-production-readiness`

Tasks:
1. Review authentication, authorization, validation, rate limiting, CORS, headers and error handling.
2. Confirm secrets are stored only in deployment environment variables.
3. Review consent, privacy notice, retention and deletion behavior for visitor data.
4. Add structured logs, health checks and error monitoring.
5. Configure production MongoDB indexes and backup strategy.
6. Configure frontend and backend origins, CORS allowlist and secure cookie/token strategy.
7. Deploy client to Vercel.
8. Deploy persistent Express + Socket.IO backend to a Node-compatible host.
9. Deploy demo site independently.
10. Run smoke tests against production and document rollback steps.

Acceptance criteria:
- Production build and smoke tests pass.
- No secrets or personal visitor data are exposed in logs.
- Deployment, environment setup, backup and rollback instructions are documented.

---

## 5. API organization

Use versioned REST endpoints under `/api/v1`. Exact request/response schemas should be maintained in the API documentation.

| Module | Example endpoint group |
|---|---|
| Auth | `/auth/login`, `/auth/logout`, `/auth/me`, `/auth/password` |
| Users | `/users` |
| Companies | `/companies` |
| Contacts | `/contacts` |
| Leads | `/leads`, `/leads/:id/stage`, `/leads/:id/assign` |
| Activities | `/public/activities`, `/activities` |
| Intent | `/companies/:id/intent`, `/companies/:id/intent/history` |
| Campaigns | `/campaigns`, `/campaigns/:id/accounts`, `/campaigns/:id/summary` |
| Tasks | `/tasks` |
| Notifications | `/notifications`, `/notifications/:id/read` |
| Analytics | `/analytics/overview`, `/analytics/pipeline`, `/analytics/campaigns` |

Use consistent status codes and error response shapes. Validate path parameters, query strings and request bodies. Paginate list endpoints and cap page sizes.

---

## 6. Cross-cutting engineering standards

### Security
- Hash passwords with bcrypt and never return password hashes.
- Verify JWT signature, algorithm, issuer, audience and expiry.
- Support session revocation and inactive-user checks.
- Enforce RBAC and record ownership on the server.
- Validate and sanitize user input; use safe database query construction.
- Apply rate limits to login and public tracking endpoints.
- Restrict CORS to known origins and protect secrets via environment variables.
- Authenticate Socket.IO connections and authorize every private room.
- Do not expose internal stack traces or secrets in API errors/logs.

### Reliability
- Use database indexes based on actual query patterns.
- Make event ingestion and reminder jobs idempotent.
- Handle concurrent score updates safely.
- Keep business logic in services and use transactions where multi-document consistency requires them.
- Add health/readiness checks and graceful server shutdown.

### Frontend quality
- Centralize API configuration and error handling.
- Keep authentication state consistent after login, logout and profile updates.
- Protect routes for usability, while relying on backend authorization for security.
- Every data screen must support loading, empty, error and success states.
- Keep feature-specific components and API calls within their feature boundary.

### Testing
- Unit tests for validation and business rules.
- API integration tests for success, failure, RBAC and ownership.
- Database tests for indexes, relationships, duplicate handling and concurrent updates.
- Frontend tests for critical forms, navigation and state.
- End-to-end tests for the full visitor-to-conversion workflow.

---

## 7. Git and pull-request workflow

Use one focused branch per phase or independently reviewable feature. Never develop directly on `main`.

```bash
git checkout main
git pull origin main

git checkout -b feat/<module-name>

# Implement the module and update tests/docs
npm test

git add .
git commit -m "feat: implement <module-name>"
git push -u origin feat/<module-name>
```

Then open a pull request to `main`.

### Pull-request checklist

- [ ] Scope matches one phase/module.
- [ ] No unrelated formatting or generated files.
- [ ] Validation and authorization are implemented server-side.
- [ ] Unit and integration tests added/updated.
- [ ] API docs and implementation status updated.
- [ ] No secrets or real credentials committed.
- [ ] CI checks pass.
- [ ] Reviewer verifies acceptance criteria.
- [ ] Merge only after checks pass.

Suggested branch sequence:
1. `chore/marketpulse-project-foundation`
2. `feat/auth-session-security`
3. `feat/user-management`
4. `feat/company-management`
5. `feat/contact-management`
6. `feat/lead-pipeline`
7. `feat/website-activity-tracking`
8. `feat/buying-intent-engine`
9. `feat/campaign-management`
10. `feat/task-management`
11. `feat/realtime-notifications`
12. `feat/analytics-dashboard`
13. `test/marketpulse-end-to-end`
14. `chore/marketpulse-production-readiness`

---

## 8. Definition of done

A module is complete only when all applicable items are true:

- [ ] Requirements and role permissions are documented.
- [ ] Data model and indexes are implemented.
- [ ] API validation, authorization and consistent errors are implemented.
- [ ] Business logic is implemented in services.
- [ ] Unit and API integration tests pass.
- [ ] Frontend workflow is connected to real APIs.
- [ ] Loading, empty, error and success states are handled.
- [ ] API docs and implementation status are updated.
- [ ] CI passes on the feature branch.
- [ ] Pull request is reviewed and merged.

## 9. Deployment topology

| Component | Deployment | Notes |
|---|---|---|
| Client | Vercel | React/Vite static build |
| Backend | Persistent Node.js host | Express API and Socket.IO must share a persistent server |
| Database | MongoDB Atlas | Production database, indexes and backups |
| Demo site | Independent static hosting | Public Jewellery ERP demo and consent-aware event producer |

Keep development, preview and production environment variables separate. Document API base URLs, allowed CORS origins, database connection, JWT/session secrets and demo tracking configuration in environment examples without including actual secret values.

---

## 10. Current execution checkpoint

This document defines the complete target plan. It does **not** claim that all phases are implemented.

- Architecture and module HLD: documented in the project architecture docs.
- Master implementation plan: this document.
- Next execution item: **Phase 0 — audit and safely migrate the current `server/` and `workspace/` directories to `backend/` and `client/`.**
- After Phase 0, implement authentication/session security before CRM and tracking features.
