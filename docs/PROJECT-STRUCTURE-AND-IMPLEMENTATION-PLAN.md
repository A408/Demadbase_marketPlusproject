# MarketPulse — Folder Structure and Implementation Plan

**Status:** Repository structure migrated on a feature branch; functional implementation remains incremental.
**Architecture:** MERN modular monolith with two React clients.

## 1. Target repository structure

```text
MarketPulse/
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── README.md
│   ├── src/
│   │   ├── config/                 # environment and MongoDB setup
│   │   ├── middleware/             # authentication, RBAC, validation, errors
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── companies/
│   │   │   ├── contacts/
│   │   │   ├── leads/
│   │   │   ├── activities/
│   │   │   ├── intent/
│   │   │   ├── campaigns/
│   │   │   ├── analytics/
│   │   │   ├── tasks/
│   │   │   └── notifications/
│   │   ├── scripts/                # admin bootstrap and demo seed
│   │   ├── app.js                  # Express app and route mounting
│   │   └── index.js                # server startup
│   └── tests/                      # API/integration tests
│
├── client/
│   ├── src/                        # authenticated React workspace
│   │   ├── auth/
│   │   ├── components/
│   │   ├── lib/
│   │   └── pages/
│   ├── public/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── demo-site/                  # separate public Jewellery ERP demo
│       ├── src/
│       ├── index.html
│       ├── package.json
│       └── vite.config.js
│
├── docs/                           # HLD, LLD, ERD, API, roadmap, status
├── data/                           # safe sample data only
├── .github/workflows/              # CI
├── package.json                    # npm workspaces and root commands
├── .gitignore
└── README.md
```

**Folder meanings**
- `backend/`: all server-side code. The browser must never access MongoDB or private secrets directly.
- `client/`: authenticated MarketPulse dashboard.
- `client/demo-site/`: separate public demo website; it sends only consented activity events to the backend.
- `docs/`: project design and delivery documentation.
- `data/`: non-sensitive fixtures and sample data.

## 2. Current migration result

The existing server application was moved under `backend/`. The authenticated React workspace was moved under `client/`. The public demo website was placed under `client/demo-site/`. Existing source files and module boundaries were preserved. Root npm workspace paths and commands were updated for the new locations.

This is a folder/workspace migration only. It does **not** mean the product modules are complete or that security gaps have been fixed.

## 3. Implementation principles

1. Deliver each milestone on its own feature branch and open a pull request.
2. Keep a modular monolith: each business module owns routes, controllers, services, validation, and models as needed.
3. Controllers handle HTTP; services own business rules; models own persistence.
4. Enforce role, team, and record ownership on the backend.
5. Add unit tests for business rules and integration tests for API, persistence, and authorization.
6. Keep visitor tracking consent-aware, minimal, and idempotent.
7. Update `docs/IMPLEMENTATION-STATUS.md` after every milestone.
8. Never commit `.env`, secrets, passwords, or real customer data.

## 4. Implementation milestones

| Order | Milestone | Work | Completion checks |
|---|---|---|---|
| 0 | Repository foundation | Folder migration, npm workspaces, shared scripts, environment examples, CI | All workspace commands resolve; clean install, tests and builds pass |
| 1 | Authentication and users | Session/token lifecycle, login/logout, current user, profile, password change, Admin user management | Auth integration tests; disabled-user and role checks; no public Admin registration |
| 2 | Companies and accounts | CRUD, detail page, search, filters, sorting, pagination, ownership/team scope | API and UI tests for all roles and record ownership |
| 3 | Contacts and leads | Contact detail/history, lead assignment, stage transitions, notes/interactions | Relationship validation, assignment permissions, lifecycle tests |
| 4 | Activity tracking | Consent flow, visitor/session identity, event ingestion, activity timeline, deduplication | Duplicate and invalid event tests; privacy/retention rules |
| 5 | Buying intent | Server-owned point calculation, score cap/bands, score history/breakdown, high-intent alerts | Exact scoring tests, concurrency/idempotency tests, no client score trust |
| 6 | Campaign management | Campaign lifecycle, audience rules, preview, target account membership, outcomes | Audience and campaign performance tests |
| 7 | Tasks and notifications | Task assignment, due dates, reminders, persistent notifications, Socket.IO | Reminder deduplication, private authenticated socket rooms, offline feed |
| 8 | Analytics | MongoDB aggregation APIs, role-scoped KPIs, pipeline/campaign/activity charts | Dashboard values reconcile with seeded database fixtures |
| 9 | Release hardening | Full test suite, security/privacy review, deployment, backup/restore, demo walkthrough | Reproducible install, CI green, documented deployment and recovery |

## 5. Definition of done for every module

A module is complete only when all applicable items are verified:

- Data model and indexes are implemented.
- API routes and request/response validation are implemented.
- Business rules live in services and have unit tests.
- Authentication, role, team, and ownership checks are tested.
- Frontend screens support loading, empty, success, and error states.
- Integration tests cover normal and forbidden workflows.
- Documentation and implementation status are updated.
- CI passes.

## 6. Recommended development order

Start with the repository foundation and identity hardening. Then complete CRM data (companies, contacts, leads) before activity tracking and intent scoring, because those modules depend on company and lead records. Build campaigns after account data is reliable. Add tasks/realtime and analytics after the underlying business events are stable. Finish with deployment and security verification.

## 7. Run commands

From the repository root:

```bash
npm install
npm run dev
npm test
npm run build
```

The root development command starts the backend, workspace client, and demo site. Configure `backend/.env` before starting the API.
