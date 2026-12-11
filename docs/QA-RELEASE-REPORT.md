# MarketPulse — QA and Release Report

**Audit date:** 11 December 2026  
**Repository:** `A408/Demadbase_marketPlusproject`  
**Production frontend:** https://marketpulse-web-production-5f59e6e5.up.railway.app  
**Worker registration:** https://marketpulse-web-production-5f59e6e5.up.railway.app/register  
**Worker sign-in:** https://marketpulse-web-production-5f59e6e5.up.railway.app/login  
**Admin sign-in:** https://marketpulse-web-production-5f59e6e5.up.railway.app/admin  
**Production API readiness:** https://marketpulse-api-production-cb01fa2b.up.railway.app/api/v1/ready

## Release result

The latest integrated MarketPulse release was merged through PR #81 (commit `8612496e85547361e4a1acbdcb053c02498a6c11`).

Railway production deployment results:

| Component | Deployment | Result |
|---|---|---|
| Frontend | `68d3293e-38c8-4ed7-aba3-81fe16d2cbb2` | SUCCESS / online |
| Backend API | `f920cece-147a-4602-96d4-984a1f0616a2` | SUCCESS / online |
| MongoDB | Existing production service | Online; existing volume preserved |

The API startup logs confirmed MongoDB connected, the API and realtime gateway listening on port 8080, and the `/api/v1/ready` health check succeeded. The frontend preview server started successfully on its assigned Railway port. Railway reported no active warnings or critical notifications after the deployment settled.

## CI and registration verification

The full CI run on PR #81 (run #277) passed:

- Clean `npm ci`
- Backend and client unit tests
- Playwright browser end-to-end tests
- Production frontend build
- Production backend Docker build

The browser test creates a fresh worker in the isolated CI test database and verifies:
1. Public registration succeeds.
2. The new user is active and receives the standard Sales Representative role.
3. Registration automatically signs the user into the worker workspace.
4. The worker cannot enter the administrator portal.
5. Duplicate registration with the same email is rejected.
6. The registered account can sign in again using email and password.

**Production test boundary:** the registration journey above was verified against the isolated CI database, not by creating a new customer account in the production database. Production deployment health checks passed, but a separate live production signup with a disposable account has not been performed.

## Authentication and security

- Public registration creates only standard Sales Representative accounts; administrator accounts remain provisioned separately.
- Passwords are hashed by the backend and public registration is rate-limited.
- Duplicate email registration is rejected.
- Admin and worker sign-in routes remain separate, with server-side role authorization.
- A wrong-portal login revokes the server-created session.
- Marketing Managers do not receive company-detail lead records or lead counts.
- The reset utility uses Mongoose's `returnDocument: 'after'` option and revokes existing sessions after an operator-triggered password reset.

No passwords, API keys, access tokens or production credentials are stored in this report.

## Theme and component consistency

The public marketing site uses the forest-green/teal brand palette. The authenticated workspace uses the existing dark-navy and indigo component theme. The new Admin Control Center reuses the same workspace cards, panels, typography, navigation and responsive breakpoints as the worker workspace, rather than introducing a separate dashboard design. This keeps the admin and worker application surfaces consistent while retaining a distinct public marketing-site presentation.

## Deployment provider note

The Vercel Git integration check reports the team's daily deployment quota limit (`api-deployments-free-per-day`). This is an external Vercel quota issue, not a source-code or CI failure. The current production frontend is deployed on Railway instead. Railway frontend and API deployment checks passed.

## Scope and limitations

This release verification covers CI, registration/login behavior in the isolated test environment, the production frontend build, backend container build, Railway deployment status and API readiness. It does not claim that every CRUD workflow, every role permission boundary, every analytics calculation or every browser/device combination has undergone complete manual production testing.

Recommended follow-up before a customer launch:
1. Perform a live production signup with an approved disposable test email, then sign in and remove/disable that test account through the admin workflow.
2. Complete role-by-role API permission tests for accounts, contacts, leads, campaigns, tasks, notifications and analytics.
3. Reconcile dashboard totals against production records.
4. Verify database backup/restore and rollback procedures.
5. Review process-local rate limiting and scheduler behavior before scaling beyond one API replica.
