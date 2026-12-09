# MarketPulse Folder Structure and Implementation Plan

## 1. Repository layout

The repository currently uses `server/` for the Express API, `workspace/` for the React application, and `demo-site/` for the public Jewellery ERP tracking demo. Keep these working paths during the first implementation phases so existing imports, scripts, and deployments are not broken.

### Target layout

```text
MarketPulse/
├── backend/                         # Node.js + Express + MongoDB API
│   ├── src/
│   │   ├── config/                   # database, environment, app config
│   │   ├── middleware/               # authentication, RBAC, validation, errors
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
│   │   ├── realtime/                 # Socket.IO gateway and room authorization
│   │   ├── utils/                    # shared helpers
│   │   ├── app.js                    # Express app composition
│   │   └── index.js                  # server entry point
│   ├── tests/                        # integration and health tests
│   ├── scripts/                      # admin bootstrap and demo seed scripts
│   ├── .env.example
│   ├── package.json
│   └── README.md
│
├── client/                           # React + Vite authenticated workspace
│   ├── public/
│   ├── src/
│   │   ├── app/                      # app shell, routing, providers
│   │   ├── auth/                     # login, auth context, route guards
│   │   ├── components/               # shared UI components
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
│   │   ├── services/                 # API and socket clients
│   │   ├── hooks/
│   │   ├── styles/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── README.md
│
├── demo-site/                        # public Jewellery ERP demo + consent-aware tracker
├── docs/                             # requirements, HLD, LLD, ERD, API, plans
├── .github/workflows/                # CI
├── package.json                      # root scripts / workspace orchestration
├── package-lock.json
├── .gitignore
└── README.md
```

## 2. Migration policy

- Current physical directories are `server/` and `workspace/`; the target names are `backend/` and `client/`.
- Do not duplicate source code into new folders or delete the existing folders as a quick rename.
- Rename each directory in a dedicated migration PR after checking every import, root script, CI workflow, environment example, deployment root directory, and README command.
- Keep `demo-site/` independent because it is a separate public website and tracking-event producer.
- Keep module code feature-oriented: routes, controller, service, model, validation, and tests stay together inside each backend module.

## 3. Implementation plan

Work in small feature branches. Every phase must include tests, documentation updates, CI validation, and a pull request into `main`. Do not start the next dependent phase until the current phase passes CI and is merged.

| Phase | Scope | Completion criteria |
|---|---|---|
| 0 | Repository baseline and folder migration | Target layout documented; safe server→backend and workspace→client migration; root scripts and CI pass |
| 1 | Authentication and user management | Persisted login sessions, logout revocation, password change, profile update, server-side role checks, auth integration tests |
| 2 | Companies and contacts | Complete CRUD, pagination, ownership/team visibility, validation, contact history and API tests |
| 3 | Leads and sales workflow | Lead assignment/reassignment permissions, valid stage transitions, stage history, follow-up ownership and tests |
| 4 | Website activity tracking | Consent-aware event collection, event idempotency, visitor-to-company association, activity timeline APIs |
| 5 | Buying intent engine | Server-only scoring, repeat-visit rules, score breakdown/history, duplicate-event and concurrent-update tests |
| 6 | Campaign management | Audience preview, account membership, campaign lifecycle, outcome metrics and tests |
| 7 | Tasks and notifications | Task assignment, overdue/reminder processing, notification read state, Socket.IO authenticated rooms and event tests |
| 8 | Analytics dashboard | Mongo aggregation endpoints, role-scoped KPIs, campaign and funnel reports, loading/empty/error UI states |
| 9 | Release hardening | API/UI integration tests, security review, privacy documentation, deployment configuration, monitoring and release checklist |

## 4. Module implementation order

1. Identity is the foundation for every protected feature.
2. Companies and contacts establish the CRM data model.
3. Leads depend on companies, contacts, and user ownership.
4. Activity tracking collects behavioural signals.
5. Intent scoring consumes activity events and updates account/lead priority.
6. Campaigns connect target accounts with marketing activity.
7. Tasks and notifications support sales execution and real-time updates.
8. Analytics aggregates trusted data from all completed modules.

## 5. Definition of done for every module

- API contract and role/ownership rules are documented.
- Request validation and consistent error responses are implemented.
- Business logic is kept in services, not duplicated in controllers.
- Unit tests cover business rules and integration tests cover API permissions.
- React screens include loading, empty, success, and error states.
- No secrets are committed; environment variables are documented in `.env.example`.
- CI passes before the pull request is merged.
- Implementation status and API documentation are updated.

## 6. Roles and key business rules

Roles: Admin, Sales Manager, Sales Representative, Marketing Manager. Authorization must be enforced by the API; hiding a button in React is not access control.

Intent score is calculated only on the server: homepage +5, product page +10, pricing page +20, brochure +15, contact/enquiry +30, repeat visit +10; maximum 100. Bands: Low 0–39, Medium 40–69, High 70–100. Duplicate events must not add score twice.

Lead stages: New → Contacted → Qualified → Proposal → Negotiation → Converted or Lost. Invalid transitions must be rejected and recorded in stage history.

Task states: Pending, In Progress, Completed, Overdue. Notifications are required for high-intent accounts, lead assignment/status changes, task reminders, and campaign milestones.

## 7. Deployment boundaries

- `client/`: deploy the React workspace to Vercel.
- `backend/`: deploy the persistent Express + Socket.IO service to a Node-compatible host.
- MongoDB Atlas: managed database.
- `demo-site/`: deploy independently as a public demo website.
- Configure API URLs, CORS origins, JWT secrets, database URLs, and tracking settings through environment variables.
