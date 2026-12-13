# MarketPulse launch readiness

**Audit date:** 13 December 2026  
**Production branch:** `main`  
**Latest observed production deployment:** `b3e5e67723b46b21313e5dc4f370c1abc4669b1b` (12 December 2026)

## Current infrastructure

| Area | Observed state | Launch interpretation |
|---|---|---|
| Railway frontend | `marketpulse-web` latest deployment SUCCESS | Existing production frontend is running |
| Railway API | `marketpulse-api` latest deployment SUCCESS; `/api/v1/ready` configured | Existing API deployment is running; perform a fresh authenticated smoke test |
| MongoDB | Railway MongoDB service with persistent `/data/db` volume | Confirm backup and restore, not just volume existence |
| Public demo site | Separate Vercel project `marketpulse-public-demo` deployed successfully from `demo-site/` | Public illustrative MarketPulse overview is live; dashboard figures are sample data and the page does not send visitor tracking events |
| AI provider | Backend configuration supports `AI_API_KEY` and `AI_GATEWAY_API_KEY`; secret values are not exposed here | Validate key/model with authenticated smoke tests |
| Feature PRs | #112–#115 are draft/unmerged | None of these feature changes are in production |

## Mandatory release blockers

- [ ] Complete organisation creation, membership, session-bound active organisation and tenant scoping across all tenant-owned API queries.
- [ ] Decide and verify the ownership mapping for legacy users and CRM records before any backfill. Do not assign old data to a tenant by guesswork.
- [ ] Add two-organisation integration tests proving cross-tenant read/write isolation for accounts, contacts, leads, activities, campaigns, tasks, notifications, analytics, automations and AI context.
- [ ] Run full CI on the final combined PR chain, including backend tests, browser E2E, frontend build and backend Docker build.
- [x] Deploy the separate static public demo overview. It uses illustrative sample data and does not send tracking events.\n- [ ] If visitor tracking is later enabled on the demo, complete consent, domain validation and token revocation tests against a non-production test tenant first.
- [ ] Verify visitor consent rejection produces no tracking requests; verify acceptance, revocation, domain mismatch and token reuse behavior.
- [ ] Test account AI briefs for Admin, Sales Manager, Sales Representative and Marketing Manager; verify inaccessible account IDs return not found and marketing context contains no lead data.
- [ ] Complete production signup/login/logout and role-based smoke tests with an approved disposable account; remove or deactivate the account afterward.
- [ ] Verify MongoDB backup, restore, retention and rollback procedures.
- [ ] Verify centralized logs, error reporting, uptime alerts and operational ownership.
- [ ] Reassess process-local rate limiting and cron schedulers before increasing API replicas.

## Deployment safety

- Keep PRs #112–#115 as drafts until all prerequisite security and CI checks pass.
- Do not merge or deploy the feature branch chain as a substitute for the legacy data ownership decision.
- Do not publish the tracking demo or invite external users until the separate demo deployment and consent flow are verified.
- Production deployment status is not equivalent to product launch readiness. The existing Railway services being online does not prove the new draft features work in production. The separate public demo is an illustrative marketing page, not an authenticated application environment.

## Known scale constraints

The backend currently runs one API replica in the observed Railway configuration. Login rate limiting and scheduled reminder/automation/intent jobs are process-local. Keep a single scheduler instance or introduce distributed coordination and shared rate limiting before horizontally scaling the API.
\n\n## Public demo\n\n- URL: https://marketpulse-public-demo.vercel.app\n- Vercel project: `marketpulse-public-demo`\n- Root directory: `demo-site/`\n- The dashboard preview is explicitly labeled illustrative; account names and metrics are sample content.\n- The public page links to the existing authenticated MarketPulse application. It does not expose CRM records or send tracking requests.\n