# MarketPulse — Complete Product Overview & Master Implementation Plan

**Product:** AI-Powered B2B Sales & Marketing Intelligence Platform  
**Architecture:** MERN modular monolith with a separate public demo site  
**Repository workflow:** feature branch → implementation → tests → pull request → CI → merge

This is the single source-of-truth document for the complete MarketPulse project. It combines the product overview, business problem, users and permissions, architecture, repository structure, module specifications, data model, API plan, business rules, implementation sequence, testing strategy, security standards, deployment topology and release checklist.

**Execution rule:** implement one phase on a feature branch, test it, open a pull request, wait for CI/review, then merge. Do not mark a phase complete merely because its folders or placeholder files exist.

> **Status snapshot (9 December 2026):** `backend/`, `client/`, and `demo-site/` are the canonical application directories. The legacy `server/` and `workspace/` trees have been audited and are removed in the dedicated cleanup PR. Core business modules and dependency remediation are implemented; remaining work is focused on frontend/E2E coverage, deployment verification, and production operations. See the implementation-status and dependency-audit documents for verified evidence.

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

The repository uses `backend/` for the API, `client/` for the authenticated React workspace, and `demo-site/` for the public demonstration website. These are the canonical workspaces used by root npm scripts and CI.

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

### Canonical target tree (requested project layout)

Use this as the top-level repository contract. Add files inside these directories as each phase is implemented; do not create duplicate legacy folders.

```text
MarketPulse/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── companies/
│   │   │   ├── contacts/
│   │   │   ├── leads/
│   │   │   ├── activities/
│   │   │   ├── intent/
│   │   │   ├── campaigns/
│   │   │   ├── tasks/
│   │   │   ├── notifications/
│   │   │   └── analytics/
│   │   ├── realtime/
│   │   ├── app.js
│   │   └── index.js
│   ├── tests/
│   ├── scripts/
│   ├── package.json
│   └── README.md
├── client/
│   ├── src/
│   │   ├── auth/
│   │   ├── components/
│   │   ├── features/
│   │   ├── services/
│   │   └── App.jsx
│   └── package.json
├── demo-site/
├── docs/
├── .github/
├── package.json
├── package-lock.json
└── README.md
```

The exact requested tree is the minimum stable structure. Shared client routing/providers, hooks, styles and feature subfolders may be introduced under `client/src/` when needed. Shared backend utilities may be introduced under `backend/src/` when needed. Keep the business modules inside `backend/src/modules/`; `realtime/` is infrastructure, not a business-domain module.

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

- Keep `backend/`, `client/`, and `demo-site/` as the only active application directories. The obsolete `server/` and `workspace/` copies are removed after the reference and deployment audit.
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
2. Keep the canonical `backend/` and `client/` paths consistent across imports, scripts, CI, documentation and deployment settings.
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
- Next execution item: **complete frontend integration/E2E coverage and verify the production deployment and operational checklist.**
- After Phase 0, implement authentication/session security before CRM and tracking features.


---

# 11. Complete product overview

## 11.1 One-line definition

MarketPulse is a B2B account intelligence and revenue operations platform that turns consent-aware website engagement and CRM data into prioritized accounts, actionable sales follow-ups, targeted campaigns and measurable pipeline reporting.

## 11.2 Business problem

B2B sales and marketing teams often work with disconnected spreadsheets, website analytics, contact lists, campaign tools and follow-up reminders. As a result:
- Sales teams cannot easily identify which accounts are actively researching a product.
- High-intent visitors may not receive timely follow-up.
- Account, contact, lead and activity information is scattered.
- Marketing cannot reliably connect target-account engagement with campaign outcomes.
- Managers lack a consistent view of pipeline health, team workload and conversion progress.

## 11.3 Proposed solution and business value

MarketPulse provides one workspace to:
1. Maintain company/account and contact records.
2. Track sales leads through a defined pipeline.
3. Collect permitted website events from a separate demo/customer website.
4. Calculate explainable buying-intent scores on the server.
5. Alert the correct sales owner when an account becomes high intent.
6. Build marketing campaigns and select eligible target accounts.
7. Create and track follow-up tasks.
8. Report on pipeline, intent, campaign and team activity.

Expected value is faster prioritization, fewer missed follow-ups, better sales/marketing coordination and clearer management reporting. These are intended outcomes; do not claim measured revenue improvement until real usage data supports it.

## 11.4 System boundaries

| System | Responsibility | Must not do |
|---|---|---|
| MarketPulse client | Authenticated internal workspace and dashboards | Decide permissions or calculate authoritative intent scores |
| MarketPulse backend | API, business rules, authorization, scoring, persistence and notifications | Trust browser-supplied roles, ownership or score values |
| MongoDB | Durable application records and indexes | Serve as a public client-facing API |
| Jewellery ERP demo site | Public demonstration pages and consent-aware event producer | Expose MarketPulse private CRM data |
| Deployment/CI | Build, test, deploy and verify each application | Store secrets in source control |

## 11.5 Primary user journeys

### Journey A — Admin setup
1. Admin is created through a secure bootstrap script.
2. Admin signs in and creates team members.
3. Admin assigns roles and reporting relationships.
4. Admin reviews global account and pipeline activity.

### Journey B — Sales account workflow
1. Sales user creates or opens a company.
2. User adds contacts and creates a lead.
3. Lead is assigned to an authorized owner.
4. Sales user records calls, notes and follow-up tasks.
5. Lead progresses through the pipeline with stage history.
6. Manager reviews team pipeline and workload.

### Journey C — Website visitor to buying-intent signal
1. Visitor opens the separate demo site.
2. Visitor is shown a clear consent choice.
3. Only after consent, the demo site creates a pseudonymous visitor/session identifier and sends permitted events.
4. Backend validates and deduplicates each event.
5. Backend associates the event with a company only when a documented, lawful matching method is available.
6. Backend calculates intent score and records the reason/history.
7. High-intent transition creates a deduplicated notification for the authorized account owner.
8. Sales user reviews the account activity and follows up.

### Journey D — Marketing campaign
1. Marketing Manager creates a campaign.
2. Marketing Manager defines eligibility criteria.
3. Backend returns an audience preview within the user's permission scope.
4. Eligible companies are added to campaign membership.
5. Campaign engagement/outcomes are recorded.
6. Marketing Manager reviews campaign performance.

### Journey E — Task and reporting
1. A user creates or receives a task linked to an account/lead.
2. Assignee updates status and completes the task.
3. Reminder worker creates due-soon/overdue notifications without duplicates.
4. Dashboard aggregates update from persisted records.

---

# 12. Module-by-module functional requirements

Each module must follow the common pattern: model/schema → validation → service/business rules → controller → routes → authorization → tests → client screen → documentation. Existing code can use a different internal file naming style if it maintains these boundaries.

## 12.1 Authentication (`auth`)
- Login with email and password.
- Logout/revoke current session.
- Read current profile.
- Change password and revoke other sessions.
- Optional refresh-token flow only if implemented with secure rotation and persisted revocation.
- Protect all private routes.
- Rate-limit login and return generic authentication errors.
- Never allow public Admin registration.

## 12.2 User management (`users`)
- Admin creates, lists, searches, updates and deactivates users.
- Allowed roles: Admin, Sales Manager, Sales Representative, Marketing Manager.
- Sales Manager may have direct reports.
- Prevent self-escalation and unauthorized role changes.
- Deactivation and sensitive role changes revoke sessions as specified.

## 12.3 Companies (`companies`)
- Create, read, update, archive and search accounts.
- Fields include company name, website/domain, industry, location, size, status, owner, intent score/band and timestamps.
- Ownership and team visibility must be server-enforced.
- Do not hard-delete accounts with dependent history; archive instead.

## 12.4 Contacts (`contacts`)
- Create, read, update, archive and search contacts.
- Link each contact to a valid company.
- Store business contact details and job title only as needed.
- Validate email format and define duplicate policy.
- Contact access follows the associated company scope.

## 12.5 Leads (`leads`)
- Create and manage leads linked to a company and optionally a contact.
- Store source, owner, assignee, value, priority, stage and stage history.
- Support authorized assignment/reassignment.
- Validate transitions and record conversion/loss reasons.
- Pipeline: New → Contacted → Qualified → Proposal → Negotiation → Converted or Lost.

## 12.6 Activities (`activities`)
- Accept a versioned allowlisted event contract.
- Support page category, brochure download, enquiry and repeat visit.
- Store event time, source, pseudonymous visitor/session key and consent evidence as appropriate.
- Support internal notes/call/email activity only through authenticated endpoints.
- Deduplicate by stable event ID/idempotency key.
- Do not collect form field contents, passwords, payment details or sensitive personal information.

## 12.7 Intent (`intent`)
- Calculate scores only on the backend.
- Keep scoring weights configurable and versioned.
- Store score history and human-readable reasons.
- Enforce bounds 0–100 and band thresholds.
- Make updates concurrency-safe and duplicate-safe.
- Notify only on a genuine transition into High band, not on every event while already High.

Default initial scoring policy:

| Signal | Points |
|---|---:|
| Homepage visit | +5 |
| Product page visit | +10 |
| Pricing page visit | +20 |
| Brochure download | +15 |
| Contact/enquiry | +30 |
| Repeat visit | +10 |

Bands: Low 0–39, Medium 40–69, High 70–100. Repeat visit must be defined using distinct sessions/time windows. The browser must never submit the authoritative score.

## 12.8 Campaigns (`campaigns`)
- Create, edit, archive and manage campaign lifecycle.
- Store name, objective, channel, budget, dates, status and owner.
- Preview audiences using permitted company fields and intent bands.
- Manage campaign-to-company membership and outcome state.
- Define metric formulas and attribution windows before reporting performance.

## 12.9 Tasks (`tasks`)
- Create, assign, list, update and complete follow-up tasks.
- Optional links to company, contact and lead.
- Store due date, priority, assignee, creator and status.
- Status values: Pending, In Progress, Completed.
- Overdue is derived when due date passes and task is not completed.
- Reminder processing must be idempotent.

## 12.10 Notifications (`notifications`)
- Persist user-specific notifications.
- Support list, unread count, mark-one-read and mark-all-read.
- Notification types include lead assignment, high-intent transition, task reminder and campaign milestone.
- Check recipient authorization on every operation.
- Persist first, emit realtime second.

## 12.11 Analytics (`analytics`)
- Overview KPIs, lead funnel, pipeline value, stage distribution, intent distribution, campaign outcomes and task workload.
- Support bounded date ranges and documented filters.
- Enforce the same role/ownership scope as source records.
- Reconcile dashboard totals with known test fixtures.
- Avoid unbounded collection scans; add indexes and aggregation limits.

## 12.12 Realtime infrastructure (`realtime`)
- Socket.IO runs on the persistent backend HTTP server.
- Authenticate each connection using the application's current session mechanism.
- Server assigns private rooms; never trust a client-provided user ID.
- Emit only after successful database writes.
- Reconnect clients fetch persisted notifications to recover missed events.
- REST APIs remain the source of truth if realtime is unavailable.

---

# 13. Role and permission matrix

This is the initial policy baseline. Implement exact checks in backend middleware/services and test both allowed and denied cases.

| Capability | Admin | Sales Manager | Sales Representative | Marketing Manager |
|---|---|---|---|---|
| Manage users/roles | All | No | No | No |
| View all companies | Yes | Team scope | Assigned/owned scope | Campaign-eligible scope |
| Manage company records | All | Team scope | Assigned/owned scope | Read scope unless explicitly granted |
| Manage contacts | All | Team scope | Assigned/owned scope | Read scope unless explicitly granted |
| Manage leads | All | Team scope/assign | Assigned/owned scope | Read campaign-related scope |
| Create/operate campaigns | All | No by default | No by default | Yes |
| View global analytics | Yes | No | No | No |
| View team analytics | Yes | Yes | Own metrics | Campaign scope |
| Manage own tasks | Yes | Yes | Yes | Yes |
| Manage team tasks | Yes | Team scope | No | No by default |

Every endpoint must answer: who can read, create, update, assign, archive and delete this resource? Default deny if no explicit permission exists.

---

# 14. API contract baseline

All APIs use `/api/v1`, JSON, consistent errors and bounded pagination. Example endpoint groups:

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/login` | Authenticate |
| POST | `/auth/logout` | Revoke session |
| GET | `/auth/me` | Current user |
| PATCH | `/auth/password` | Change password |
| GET/POST | `/users` | Admin user management |
| GET/POST | `/companies` | Company list/create |
| GET/PATCH | `/companies/:id` | Company detail/update |
| GET/POST | `/contacts` | Contact list/create |
| GET/POST | `/leads` | Lead list/create |
| PATCH | `/leads/:id/stage` | Stage transition |
| POST | `/leads/:id/assign` | Assign lead |
| POST | `/tracking/events` | Consent-aware public event intake |
| GET | `/activities` | Authorized activity feed |
| GET | `/companies/:id/intent` | Current intent summary |
| GET | `/companies/:id/intent/history` | Intent explanation/history |
| GET/POST | `/campaigns` | Campaign list/create |
| GET/POST | `/tasks` | Task list/create |
| GET | `/notifications` | User notifications |
| PATCH | `/notifications/:id/read` | Mark notification read |
| GET | `/analytics/overview` | Role-scoped KPIs |
| GET | `/analytics/pipeline` | Pipeline reporting |

Standard success response should be predictable (for example, `{ "success": true, "data": ... }`). Standard failure response should contain a stable machine-readable code and safe message (for example, `{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "..." } }`). Never return stack traces, secrets or raw database internals.

---

# 15. Frontend screens and navigation plan

The authenticated client should provide:
- Login and session/profile controls.
- Role-aware application shell and navigation.
- Dashboard overview with role-scoped KPIs.
- Companies/accounts list, filters and account detail.
- Contacts list and contact detail.
- Leads list, pipeline board and lead detail/timeline.
- Buying-intent list, score band and score explanation/history.
- Campaign list, campaign editor, audience preview and campaign detail.
- Task list, filters, task create/edit and due status.
- Notification center and unread indicator.
- Admin user management.
- Loading, empty, error, permission-denied and success states on all data screens.

Use shared components for tables, forms, filters, dialogs, badges, pagination and error states. Keep feature-specific API functions and UI inside the relevant feature boundary; centralize base URL, auth headers and error handling in `services/`.

---

# 16. Environment and configuration plan

Maintain safe example files only. Never commit actual `.env` files or credentials.

| Variable | Application | Purpose |
|---|---|---|
| `NODE_ENV` | Backend | Runtime environment |
| `PORT` | Backend | HTTP port |
| `MONGODB_URI` | Backend | MongoDB connection |
| `JWT_ACCESS_SECRET` | Backend | Signing secret (strong, unique, production-managed) |
| `JWT_ISSUER` / `JWT_AUDIENCE` | Backend | Token claim validation |
| `CLIENT_ORIGIN` | Backend | CORS allowlist |
| `DEMO_COMPANY_ID` | Backend/demo | Demo account association |
| `VITE_API_BASE_URL` | Client | Backend API base URL |
| `VITE_TRACKING_API_URL` | Demo site | Event ingestion URL |

Validate required configuration at startup. Fail fast in production when secrets/origins are missing or insecure. Keep development, preview and production credentials separate.

---

# 17. Quality gates and test plan

## Backend
- Unit tests: validators, stage transitions, scoring, role policies, reminder scheduling.
- Integration tests: every route's success, validation failure, unauthenticated access, wrong role and wrong ownership.
- Data tests: unique indexes, references, archive behavior, idempotency and concurrent score changes.
- Security tests: brute-force throttling, malformed/expired/revoked tokens, inactive users, privilege escalation and mass assignment.

## Client
- Component tests: forms, tables, filters, loading/empty/error states.
- Auth tests: login, logout, expired session and protected routes.
- Feature tests: lead stage updates, task completion, audience preview and notification state.
- Accessibility: keyboard navigation, labels, focus states and contrast.

## End-to-end
Automate the full visitor-to-sales workflow described in Journey C, plus user provisioning, lead pipeline, campaign and task workflows.

## Required CI gates
- Clean dependency installation and lockfile consistency.
- Backend tests.
- Client production build and tests where configured.
- Demo-site build.
- Lint/type checks where configured.
- No committed secrets.
- PR review and passing required checks before merge.

---

# 18. Delivery milestones and dependency order

| Milestone | Scope | Depends on |
|---|---|---|
| M0 | Repository structure, scripts, env examples and CI | None |
| M1 | Authentication, sessions and RBAC | M0 |
| M2 | User management | M1 |
| M3 | Companies and ownership | M1–M2 |
| M4 | Contacts | M3 |
| M5 | Leads and pipeline | M3–M4 |
| M6 | Consent-aware activities and demo integration | M3 |
| M7 | Intent scoring and notifications trigger | M6 |
| M8 | Campaigns and audience selection | M3, M7 |
| M9 | Tasks and reminders | M3–M5 |
| M10 | Persisted notifications and Socket.IO | M7, M9 |
| M11 | Analytics dashboards | M3–M10 |
| M12 | E2E, security and production release | All prior milestones |

Do not start dependent modules before their prerequisites have stable APIs and tests. Parallel work is acceptable only when module contracts are agreed and shared files are not being edited concurrently.

---

# 19. GitHub execution procedure

For every milestone:
1. Pull latest `main`.
2. Create a focused branch using the branch naming plan.
3. Inspect existing implementation before editing; reuse working code.
4. Implement only the milestone's scope.
5. Add tests and update docs/status.
6. Run relevant tests/build locally or in CI.
7. Push the branch and open one PR to `main`.
8. Review the diff for accidental deletes, secrets, unrelated changes and broken imports.
9. Wait for CI and address failures.
10. Merge only after review and passing checks.
11. Verify the merged main branch and update the implementation checkpoint.

Example:

```bash
git checkout main
git pull origin main
git checkout -b feat/<module>
npm install
npm test
npm run build
git add .
git commit -m "feat: implement <module>"
git push -u origin feat/<module>
```

Never claim tests passed unless an actual test run reports success. Never mark a phase complete based only on a PR being opened.

---

# 20. Live project status and next action

**Status verified on 9 December 2026:** PR #17 (expanded implementation-plan documentation), PR #18 (repository structure migration) and PR #19 (complete product/implementation plan) are all closed and merged. Their merge confirms those documentation/repository changes only; it does not prove that authentication, CRM modules, tracking, intent scoring, campaigns, tasks, notifications, analytics or production deployment are complete. The agent must inspect the current main tree and actual tests before assigning implementation status.

**Next action:** perform the Phase 0 repository audit described in Section 21. If the target structure and quality gates are genuinely satisfied, record evidence and proceed to M1 authentication/session security. Otherwise, open a focused Phase 0 repair PR first. Keep this status section current after every merged milestone.

# 21. Agent execution playbook — start to production finish

This section is the operating contract for a coding agent implementing MarketPulse. It defines the lifecycle from repository discovery to production handover. Execute phases in order, preserve working code, and report evidence rather than assumptions.

## 21.1 Mission and non-negotiable rules

**Mission:** deliver a secure, tested, usable and deployable MarketPulse product matching this specification.

The agent must:
- Treat this document, approved architecture documents and accepted API contracts as the source of truth. Stop and report conflicts before coding.
- Inspect live main before every phase. Never assume folder trees, scripts, models or previous agent claims are accurate.
- Reuse and improve existing code; do not replace working applications wholesale to match a preferred template.
- Work in one small, independently reviewable phase per branch and PR.
- Never commit directly to main, force-push, rewrite history, expose secrets or run destructive database operations without explicit approval.
- Never invent environment values, test results, deployed URLs, user records or business metrics.
- Never mark a feature complete because a folder, placeholder, mock screen or open PR exists.
- Ask for a decision only when a real product/security ambiguity blocks safe progress. Otherwise choose the least risky documented approach.
- Keep credentials in environment variables or secret stores. Commit only safe example environment files.
- Enforce permissions and business rules on the server; hiding client controls is not authorization.
- Prefer maintainable code over unnecessary services, abstractions or speculative features.

## 21.2 Agent roles

A lead/orchestrator owns planning and integration. It may delegate only after contracts and file ownership are agreed.

| Role | Responsibility | Required output |
|---|---|---|
| Lead/orchestrator | Audit, dependency order, contracts, integration and release decision | Phase plan and integration report |
| Backend agent | API, persistence, validation, authorization and domain logic | Tested endpoints/services |
| Frontend agent | Role-aware screens and API integration | Working screens and UI states |
| QA/security agent | Regression, permission and security review | Test evidence and findings |
| DevOps agent | CI, configuration, deployment and monitoring | Pipeline and runbook |
| Documentation agent | Architecture, API, setup and status | Docs matching shipped behavior |

A single agent may perform multiple roles. Parallel agents must not edit the same files or change shared contracts without coordination.

## 21.3 Start: repository discovery and baseline

Before coding, the agent must:

1. Confirm repository identity, default branch and working-tree state.
2. Fetch latest main and inspect the complete tree, README files, package manifests, lockfiles, environment examples, CI workflows, deployment configuration and ignore rules.
3. Identify actual backend, client and demo-site entry points. Do not assume directory names from the target tree.
4. Inspect routes, models/schemas, middleware, components, tests and scripts. Find TODOs, placeholders, duplicate implementations and dead code.
5. Check dependency and lockfile consistency; avoid unrelated upgrades.
6. Run existing install, lint, test and build commands. Record exact commands and results; explain any command that cannot run.
7. Inspect relevant Git history and open PRs/issues.
8. Check for committed secrets without printing secret values into logs or reports.
9. Produce a baseline report: existing behavior, broken behavior, missing pieces, risks, commands run and proposed scope.

**Start gate:** do not implement a feature until entry points, test commands, data flow and affected files are understood. If baseline validation fails, repair tooling or report the blocker first.

## 21.4 Plan each phase before implementation

Create a brief containing:
- User/business outcome, in-scope and out-of-scope behavior.
- Roles, permissions and ownership rules.
- Data model, indexes and migration/backfill needs.
- API request/response contracts and error cases.
- Frontend routes/screens and interaction states.
- Security/privacy considerations.
- Unit, integration, UI and end-to-end test cases.
- Expected files, dependencies, acceptance criteria and rollback considerations.

Agree API/schema contracts before parallel frontend/backend work. Record significant architecture/security/persistence decisions in an Architecture Decision Record.

## 21.5 Repeatable module implementation cycle

For every module, follow this sequence:

1. **Contract:** confirm fields, validation, permissions, endpoint shape, error codes and event behavior.
2. **Data layer:** implement schema/model, indexes, references, timestamps and safe archive behavior.
3. **Validation:** validate route params, query strings and request bodies; reject unauthorized fields.
4. **Domain service:** put business rules in testable services, not oversized route handlers or UI components.
5. **Authorization:** enforce authentication, role and record-level ownership/team scope on the server.
6. **Controller/routes:** connect validated input to services and return the standard API envelope.
7. **Tests:** cover success, invalid input, unauthenticated access, wrong role, wrong owner, duplicate requests and failures.
8. **Frontend:** connect real APIs and include loading, empty, validation, error, success and permission-denied states.
9. **Integration:** verify the full user journey across client, API and database.
10. **Documentation:** update API, setup/configuration and implementation status.

Never present mock data as live data or fake API success as a completed feature. Label and isolate demo fixtures.

## 21.6 Full delivery phases and exit gates

| Phase | Work | Exit gate |
|---|---|---|
| P0 — Foundation | Verify repository layout, scripts, lockfiles, env examples, CI and startup | Clean install/build/test baseline; no accidental code loss |
| P1 — Authentication | Login/logout, persisted session/token revocation, profile, password change, protected routes | Expired/revoked/inactive sessions denied; auth tests pass |
| P2 — Users | Admin bootstrap, user CRUD/deactivation, roles and reporting relationships | Admin-only controls and privilege-escalation tests pass |
| P3 — Companies | CRUD/archive/search, ownership and team scope | Record-level access tests and indexes verified |
| P4 — Contacts | CRUD/archive/search, company relationship and duplicate policy | Invalid relationship and unauthorized access tests pass |
| P5 — Leads | Pipeline, assignment, stage history, conversion/loss reasons | Valid/invalid transition and ownership tests pass |
| P6 — Activities | Consent UX, event contract, allowlist, IDs, deduplication and safe association | No event before consent; duplicates have no repeated effect |
| P7 — Intent | Server-only scoring, history/reasons, thresholds and concurrency safety | Score fixtures, bounds, idempotency and transition tests pass |
| P8 — Campaigns | Lifecycle, audience preview, membership and outcomes | Audience permissions and metric definitions verified |
| P9 — Tasks | CRUD/assignment, due-state and reminders | Ownership, overdue and duplicate-reminder tests pass |
| P10 — Notifications/realtime | Persisted notifications, unread operations and authenticated private socket rooms | REST works without sockets; unauthorized room access denied |
| P11 — Analytics | Role-scoped aggregates, filters, date bounds and dashboards | KPIs reconcile to fixtures and permission scopes |
| P12 — Hardening | Full workflows, regression, accessibility, performance and security | E2E passes; critical/high findings resolved or accepted |
| P13 — Production | Production config, indexes/backups, deployment, smoke tests, monitoring and rollback | Production smoke tests and handover runbook verified |

A phase may use multiple PRs when large. Each PR must be independently testable and must not leave main broken.

## 21.7 Test strategy

Choose test layers for every changed behavior:
- **Unit:** lead transitions, intent scoring, role policies and task due-state.
- **Integration:** route, middleware and database behavior, including denied access.
- **Component:** form validation, table states, filters, dialogs and role-aware navigation.
- **End-to-end:** complete workflows using isolated test databases and synthetic accounts.
- **Security:** auth bypass, revoked sessions, privilege escalation, IDOR/ownership bypass, mass assignment, injection, rate limits, CORS and sensitive-data leakage.
- **Reliability:** duplicate events, retries, concurrent updates, reconnects and dependency failures.
- **Accessibility:** keyboard use, labels, focus and contrast.

Tests must be deterministic and isolated. Never use production/customer personal data in tests. Add regression coverage for each bug fix.

## 21.8 Branch and PR protocol

For each phase:

1. Sync latest main.
2. Create a focused branch, for example feat/auth-session-security or feat/lead-pipeline.
3. Keep changes scoped; exclude build output, local secrets and unrelated formatting.
4. Use descriptive commits, for example feat(auth): add persisted session revocation.
5. Run relevant tests locally and CI on the PR.
6. Open one PR to main with problem, scope, design, API/schema changes, test commands/results, security impact, migration/rollback notes and known limitations.
7. Review the full diff for accidental deletion, unrelated changes, secrets, dependency drift and missing tests.
8. Resolve feedback and CI failures. Never bypass required checks.
9. Merge only after approval and required checks pass under repository policy.
10. Verify the merge on main, run post-merge smoke checks and update implementation status.

If CI is unavailable, report a blocker; do not claim CI passed. A PR closed without merge is not part of main.

## 21.9 Database and data safety

- Prefer additive, backward-compatible schema changes.
- Document migration order, expected duration, indexes and rollback/forward-fix strategy.
- Inspect production usage before renames or destructive changes.
- Back up data before production migrations and verify restore procedures.
- Avoid destructive startup migrations or automatic collection/index drops.
- Make scripts idempotent where practical; require explicit environment confirmation for destructive operations.
- Use synthetic fixtures, never real customer records, in seed scripts.
- Ensure duplicate event/task/notification processing is safe under retries.

## 21.10 Security and privacy release gates

Verify that:
- Passwords use an appropriate password-hashing algorithm and safe parameters.
- Session/token expiry, revocation and rotation are documented and tested.
- Admin bootstrap is controlled; public registration cannot create privileged users.
- Every protected API enforces role and record ownership on the server.
- Inputs are validated and errors do not leak internals.
- Rate limits protect authentication and public event ingestion.
- CORS is an explicit allowlist; cookies, if used, have secure attributes.
- Secrets are managed outside source control.
- Tracking is consent-aware, data-minimized and does not capture form contents or sensitive data.
- Socket connections are authenticated and private rooms are assigned by the server.
- Dependencies and deployment configuration are reviewed for known risks.

Unresolved critical security issues block release. High-severity issues require remediation or documented risk acceptance by the project owner.

## 21.11 Production finish line

The agent may recommend “production ready” only when evidence exists for all applicable checks:

- [ ] Required product journeys work against real APIs and persistent storage.
- [ ] All role/ownership rules are tested, including denied access.
- [ ] Backend, client and demo site have reproducible production builds.
- [ ] CI is green on the release commit.
- [ ] Database indexes, backups and restore procedure are verified.
- [ ] Production environment and CORS settings are verified without exposing values.
- [ ] Deployment health checks and API smoke tests pass.
- [ ] Logs/error monitoring work without logging secrets or sensitive payloads.
- [ ] Performance and rate-limit checks are complete.
- [ ] Accessibility and responsive checks cover primary screens.
- [ ] Limitations, operational owner, support procedure and rollback plan are documented.
- [ ] README, setup guide, API docs, architecture and implementation status match shipped behavior.
- [ ] Release tag/version and changelog are recorded.

After release, monitor errors, failed jobs, database health and feedback during stabilization. The final handover must include verified deployment URLs, release commit, completed scope, test evidence, known limitations, environment setup ownership and rollback instructions.

## 21.12 Agent progress report template

At the end of every session or PR, report:

~~~text
Project: MarketPulse
Phase:
Branch:
PR:
Status: not started | in progress | blocked | ready for review | merged | verified
Implemented:
Not implemented:
Files changed:
Commands/tests run:
Results:
Security/permission checks:
Known risks or blockers:
Next exact action:
Evidence/links:
~~~

Use “implemented” only for behavior present in code, “tested” only for tests actually run, “merged” only after GitHub confirms merge, and “verified in production” only after a production smoke test succeeds.

## 21.13 Definition of project completion

MarketPulse is complete when all required modules and end-to-end journeys in Sections 11–18 are implemented, integrated, permission-tested, documented and deployed; all P13 release gates are satisfied; and the project owner receives the production handover report. A merged planning document, completed folder tree, dashboard mockup or open PRs do not constitute project completion.
