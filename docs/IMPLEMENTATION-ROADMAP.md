# MarketPulse Implementation Roadmap

Each milestone is delivered on a feature branch and reviewed through a pull request. Existing code is treated as a starting point, not as proof that a module is complete.

## Delivery milestones

| Milestone | Scope | Exit criteria |
|---|---|---|
| A | Architecture baseline | Complete module-wise HLD, requirements, LLD, ERD, API contract, repository rules, and implementation status audit |
| B | Identity hardening | Authentication/user flows, secure token lifecycle, Admin bootstrap, profile/password workflows, RBAC and integration tests |
| C | CRM completion | Company/contact/lead detail flows, manager assignment, lead history, validation and ownership tests |
| D | Activity and intent | Consent-aware demo tracking, account association, event timeline, idempotency, scoring breakdown and integration tests |
| E | Campaign completion | Campaign lifecycle, audience preview, account targeting, outcomes and performance reporting |
| F | Tasks and realtime notifications | Task assignment, reminder deduplication, persisted notifications, authenticated private Socket.IO rooms and offline retrieval |
| G | Analytics | Database-backed aggregation APIs, role-scoped KPIs/charts and fixture-based integration tests |
| H | Release hardening | Lockfile, CI checks, security/privacy review, deployment guide, backup/restore and final demo verification |

## Implementation rules

- Use one coherent feature branch and pull request per milestone.
- Keep the modular-monolith boundaries: routes/controllers validate and delegate; services own business rules; models own persistence.
- Enforce role, team and record ownership on the server.
- Do not trust client-supplied roles, owners, intent scores, visitor repeat flags, or analytics totals.
- Add tests for business rules and authorization boundaries.
- Keep visitor tracking consent-aware and data-minimal.
- Never commit secrets, environment files, or real customer data.
- Update the implementation status document after each milestone.

## Current milestone

**Milestone A — Architecture baseline.** The detailed module-wise HLD and implementation audit are being consolidated before the implementation gaps are addressed.

See [module implementation status](IMPLEMENTATION-STATUS.md), [complete module-wise HLD](HLD-All-Modules.md), [requirements](REQUIREMENTS.md), [LLD](LLD.md), [ER diagram](ER-Diagram.md), and [API documentation](API-Documentation.md).
