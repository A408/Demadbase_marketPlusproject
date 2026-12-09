# MarketPulse API Contract

Base URL: /api/v1. All responses are JSON. Protected routes require a valid access token.

## Response conventions
Success: resource or { data, meta? }. Error: { "error": { "code": "...", "message": "...", "details": [] } }.

## Route groups

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | /health | Public | Process health |
| GET | /ready | Public | Dependency readiness |
| POST | /auth/register | Admin only | Create non-admin user |
| POST | /auth/login | Public, rate limited | Authenticate |
| GET | /auth/me | Authenticated | Current identity |
| POST | /auth/logout | Authenticated | End client session |
| / | /companies | Role-scoped | Account management |
| / | /contacts | Role-scoped | Contact management |
| / | /leads | Role-scoped | Lead pipeline |
| POST | /tracking/events | Public, rate limited | Consent-aware activity |
| / | /campaigns | Marketing/Admin | Campaign management |
| / | /tasks | Role-scoped | Task management |
| / | /notifications | Authenticated | In-app notifications |
| GET | /analytics/* | Role-scoped | Aggregated metrics |

Route groups are planned contracts; endpoints become available as their implementation phases merge. Never assume an undocumented route exists.
