# MarketPulse — QA and Release Report

**Audit date:** 10 December 2026  
**Repository:** `A408/Demadbase_marketPlusproject`  
**Production frontend:** https://marketpulse-client.vercel.app  
**Admin portal:** https://marketpulse-client.vercel.app/admin  
**Team portal:** https://marketpulse-client.vercel.app/login  
**Production API readiness:** https://marketpulse-api-production-cb01fa2b.up.railway.app/api/v1/ready

## Executive result

The production frontend and backend are deployed. Railway reports the API and MongoDB services online, with one running replica each and no active Railway warnings or critical issues at the time of final verification. The production Vercel deployment is READY.

Two authentication fixes have been merged:
- PR #74 adds an operator-only admin/worker password reset utility, bcrypt hashing, active-session revocation and an authentication smoke-test script.
- PR #75 revokes a server-created session when a user signs into the wrong portal, and adds a Playwright regression test.

The secure reset was executed against the production MongoDB through the backend pre-deploy step. The admin account was updated and 13 active sessions were revoked. A separate Sales Representative worker account was created. Passwords are intentionally excluded from this repository report.

## Authentication verification

The production authentication smoke test reported:

| Check | Result |
|---|---|
| Admin login | PASS — `aman@gmail.com`, role `Admin` |
| Admin logout | PASS |
| Worker login | PASS — `worker@marketpulse.demo`, role `Sales Representative` |
| Worker logout | PASS |
| Invalid-password rejection | PASS — API returned HTTP 401 as expected |

The smoke test checks the returned account email, role and access token, then logs each account out. The invalid-password test confirms the API rejects incorrect credentials.

## Production service verification

| Component | Result |
|---|---|
| Vercel client production deployment | READY |
| Railway API deployment | SUCCESS / online |
| MongoDB service | Online |
| MongoDB persistent volume | Existing 500 MB volume remains attached |
| API readiness | Health check succeeded |
| Railway service warnings / criticals | 0 / 0 |

The Railway runtime logs confirmed MongoDB connected, API and realtime gateway listening, and the readiness health check succeeded. Existing MongoDB storage was preserved; no database or volume was recreated.

## Production traffic review

The inspected production request window showed successful authenticated traffic for:
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `GET /api/v1/analytics/overview`
- `GET /api/v1/notifications`
- Socket.IO WebSocket upgrade

The login smoke test generated an expected HTTP 401 for its deliberately incorrect password. This is a successful negative test, not an application failure.

## Bug found and fixed

**Wrong-portal login left a persisted session active.**

The API created a valid session before the frontend checked whether the account belonged in the Admin or team portal. Previously, a role mismatch displayed an error but did not revoke that session.

Fix: the frontend now calls the authenticated logout endpoint to revoke the rejected session before displaying the portal error. A Playwright regression test verifies logout returns HTTP 200 and no token is stored in browser session storage.

PR: https://github.com/A408/Demadbase_marketPlusproject/pull/75

## CI and code verification

The repository CI workflow includes dependency installation, backend tests, client tests, browser E2E tests, frontend builds and production backend container build.

- PR #75 CI completed successfully, including the new portal-session regression test.
- PR #74 CI completed successfully for its reset workflow changes.
- Node syntax checks passed for the reset and authentication smoke-test scripts.
- The admin and worker production authentication smoke test passed.

PRs:
- https://github.com/A408/Demadbase_marketPlusproject/pull/74
- https://github.com/A408/Demadbase_marketPlusproject/pull/75

## Scope and limitations

This is a production deployment and authentication-focused QA report, not a claim that every feature has undergone a complete manual browser test. The inspected production traffic confirms the listed routes and WebSocket connection; it does not prove every CRUD workflow, every role permission boundary, every analytics calculation, or every edge case.

Further recommended QA before a formal customer launch:
1. Run a complete browser journey for each role across accounts, contacts, leads, campaigns, tasks, notifications and analytics.
2. Verify every role-specific API permission boundary with negative tests.
3. Review production data with the product owner and reconcile dashboard totals.
4. Verify backup/restore and rollback procedures.
5. Review the process-local login rate limiter and reminder scheduler before scaling beyond one API replica.

## Credential handling

The reset passwords were supplied through Railway's protected service environment and are not committed to GitHub or included in this report. The temporary bootstrap variables were blanked after the successful reset and login verification. The report intentionally contains account identifiers and roles, but no passwords.

For a live demonstration, share the temporary credentials directly with the presenter and rotate them after the demonstration.
