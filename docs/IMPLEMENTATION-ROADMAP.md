# MarketPulse Implementation Roadmap

Each phase is a pull-request-sized milestone. A module is complete only after API, UI, authorization, validation and tests are present.

| Phase | Scope | Exit criteria |
|---|---|---|
| 0 | Architecture and foundation | Monorepo, env validation, health/readiness, Mongo connection, React shells, CI |
| 1 | Auth and users | Login, logout, current user, password hashing, RBAC, admin bootstrap |
| 2 | Companies and contacts | CRUD, filters, ownership, validation, indexes |
| 3 | Leads and pipeline | Lead CRUD, status transitions, assignment, history |
| 4 | Tracking and intent | Public event endpoint, consent, dedupe, scoring, score bands |
| 5 | Campaigns | Campaign CRUD, audience rules, account membership, results |
| 6 | Tasks and notifications | Assignment, due dates, reminders, in-app notification feed |
| 7 | Analytics and realtime | Aggregations, role-scoped dashboards, authenticated Socket.IO |
| 8 | Release hardening | Integration/e2e tests, privacy review, deployment docs and demo seed |

Current milestone: Phase 0 — architecture baseline and application foundation.
