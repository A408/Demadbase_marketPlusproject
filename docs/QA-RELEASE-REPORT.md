# MarketPulse — QA and Release Report

**Audit date:** 11 December 2026  
**Repository:** `A408/Demadbase_marketPlusproject`  
**Current production frontend:** https://marketpulse-web-production-5f59e6e5.up.railway.app  
**Worker registration:** https://marketpulse-web-production-5f59e6e5.up.railway.app/register  
**Worker sign-in:** https://marketpulse-web-production-5f59e6e5.up.railway.app/login  
**Admin sign-in:** https://marketpulse-web-production-5f59e6e5.up.railway.app/admin  
**Production API readiness:** https://marketpulse-api-production-cb01fa2b.up.railway.app/api/v1/ready

## Current release status

The current production release is commit `b2f7e9702af7ef702a0568a35b8ef43be54f0dc9` on `main`.

| Component | Current deployment | Result |
|---|---|---|
| Frontend | `4b03169d-f96a-436b-8f20-913284824d90` | SUCCESS; Railway service online |
| Backend API | `b57a932b-9beb-4efd-a8ba-c075b3ffb679` | SUCCESS; Railway service online |
| MongoDB | Existing production service and persistent volume | Online |

Railway reports one running replica for the frontend and API, no active warnings or critical notifications, and no pending deployment changes. The API's `/api/v1/ready` health check passed on the production deployment. The frontend preview server is listening on Railway's assigned port.

## CI and failed-check resolution

The older CI run `48728591836` (run #273) failed in the browser suite because an obsolete E2E test still expected registration to wait for administrator approval. That assertion no longer matched the intended public-worker-registration behavior.

PR #81 replaced the obsolete test with a complete browser journey for the new behavior. The latest main-branch CI run [#283](https://github.com/A408/Demadbase_marketPlusproject/actions/runs/48730465534) completed successfully. All required steps passed:

- Clean `npm ci`
- Backend and client unit tests
- Playwright browser end-to-end tests
- Production frontend build
- Production backend Docker build

The E2E worker registration test runs against the isolated CI MongoDB database. It verifies account creation, automatic sign-in, the default Sales Representative role, duplicate-email rejection, worker/admin portal separation, and subsequent email/password sign-in. The suite also verifies administrator sign-in and sign-out, invalid credentials, admin-created team accounts, and worker password change.

## Railway deployment failures and resolution

Two earlier frontend deployments failed because Railway initially attempted to build from the repository root and could not detect a start command. The frontend service was then configured with the `client` root directory and the Vite preview start command. The current frontend deployment is successful and online. Those failed attempts are historical and are not the active deployment.

The Vercel Git integration check still reports the team's daily deployment quota. This is an external provider limit; it does not represent a source-code test failure. Railway currently hosts the production frontend and API.

## Theme and component consistency

The public landing page, registration page and login pages use a shared forest/emerald direction. Worker and administrator workspace screens share the same navigation, typography, cards, panels, forms and responsive layout. The Admin Control Center uses the existing workspace component system; it is not a separate visual system. This update replaces the remaining rust/orange public-site accent and the main indigo workspace accents with the same emerald palette. Admin and worker access remain distinct by route and role authorization, not by unrelated visual styling.

## Authentication and security checks

- Public registration creates only standard Sales Representative accounts; administrator self-registration remains disabled.
- Passwords are hashed by the backend and public registration is rate-limited.
- Duplicate email registration is rejected.
- Admin and worker portals remain separate and role enforcement is server-side.
- A wrong-portal login revokes the rejected session.
- Marketing Managers do not receive company-detail lead records or lead counts.

## Production test boundary

The registration/login browser journey has passed in CI using a disposable, isolated test database. Production frontend and backend deployment health are confirmed by Railway. A new disposable account has **not** been created in the live production database as part of this verification; therefore this report does not claim a live production signup journey has passed. The live production website should be tested with an explicitly approved disposable email account, then that account should be removed or disabled through the admin workflow.

## Scope and remaining release checks

This verification covers CI, role-based browser acceptance tests, frontend build, backend container build, Railway deployment status and API readiness. It does not claim every CRM CRUD workflow, every role permission boundary, every analytics calculation or every device size has been manually tested against production.

Recommended next checks before customer launch:
1. Perform a production signup with an approved disposable test email; verify sign-in, worker portal access and duplicate-email rejection; then remove/disable the test account.
2. Complete role-by-role API permission tests for accounts, contacts, leads, campaigns, tasks, notifications and analytics.
3. Reconcile dashboard totals against production records.
4. Verify database backup/restore and rollback procedures.
5. Review process-local rate limiting and scheduler behavior before scaling beyond one API replica.
