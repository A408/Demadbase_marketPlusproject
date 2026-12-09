# MarketPulse Quality Assurance Plan

## Purpose
This plan defines repeatable white-box, black-box, integration, security and browser testing. A green build is evidence that configured checks passed; it is not proof that every production workflow is defect-free.

## White-box testing (inside the code)
Test implementation branches and business rules directly:
- Authentication: missing/malformed bearer token, invalid JWT, revoked session, expired session, inactive user.
- Authorization: each role against each route; manager team scope; representative ownership; cross-company and cross-owner access attempts.
- Validation: missing fields, wrong types, malformed ObjectIds, unsupported enums, oversized strings, empty updates and invalid date ranges.
- Business rules: lead transition graph, Lost reason requirement, assignment eligibility, company deletion with dependencies, consent requirement, idempotent activity ingestion, intent score cap and bands.
- Failure handling: MongoDB unavailable, provider timeout/rate limit, malformed provider response, duplicate-key races, Socket.IO disconnect and reconnect.
- Data correctness: aggregation totals, date boundaries, zero denominators, empty datasets and role-scoped analytics.
Use unit tests for pure services and controller tests with dependency stubs. Prefer public contract tests over assertions tied to private implementation details.

## Black-box testing (from the user's perspective)
Run these workflows through the HTTP API and browser:
1. Sign in with valid credentials; reject invalid credentials.
2. Open Overview; verify metrics load and refresh without a page reload.
3. Create an account, open its detail, edit it, and verify persisted changes after refresh.
4. Create a contact for that account; reject a contact linked to a different/nonexistent account.
5. Create a lead, move it through allowed stages, and reject skipped transitions.
6. Assign a lead to an eligible teammate; reject an out-of-team assignment.
7. Submit a website event without consent (must be rejected); submit with consent and an idempotency key (must not double count on retry).
8. Verify buying-intent score and band after each event; verify score never exceeds 100.
9. Create and update a campaign; verify only permitted roles can manage it.
10. Create tasks, complete them, and verify overdue/open counts.
11. Receive a private notification; verify another user cannot read it.
12. Sign out; verify protected routes and API calls reject the revoked session.
13. Ask Copilot about pipeline priorities; verify the response uses role-scoped aggregate data and does not claim to execute actions.
14. Test desktop, tablet and mobile layouts; verify keyboard focus and accessible labels.

## Security and abuse cases
- Attempt IDOR by substituting another user's company, lead, task, contact and notification IDs.
- Attempt role escalation by sending role, ownerId, intentScore, repeatVisit or analytics totals in request bodies.
- Attempt mass assignment, NoSQL operator injection, regex metacharacter abuse and oversized JSON payloads.
- Verify CORS rejects unapproved origins and production refuses weak secrets or loopback database URIs.
- Verify Copilot requires authentication, validates message/history length, uses server-calculated role scope, sends no contact/visitor identifiers to the provider, and handles provider failures without exposing API keys or raw upstream errors.
- Verify no secrets or .env files appear in Git history or build artifacts.

## Test pyramid and commands
| Layer | Tool | Command |
|---|---|---|
| Backend unit/controller | Node test runner | npm --workspace backend test |
| MongoDB API integration | Node test runner + isolated test DB | npm run test:integration |
| React component | Vitest + Testing Library | npm --workspace client test |
| Browser acceptance | Playwright | npm run test:e2e |
| Production builds | Vite | npm run build |
| Dependency audit | npm | npm audit --omit=dev |
Run tests against a disposable database only. Never point integration or E2E suites at production data.

## Defect workflow
For every defect, record: ID, severity, role, environment, preconditions, exact reproduction steps, expected result, actual result, evidence/log correlation ID, suspected layer, regression test, fix commit and retest result.
- P0: data exposure, privilege escalation, destructive data loss or service-wide outage.
- P1: core workflow blocked, incorrect persisted business data or authentication failure.
- P2: important workflow degraded with a workaround.
- P3: cosmetic or low-impact usability issue.
Fix the root cause, add a regression test, rerun the narrow test first, then the full required suite. Do not close a defect based only on a code change; close it after a reproducible retest.

## Release gate
A change is ready for review only when changed-package tests, integration tests where applicable, both frontend builds, browser tests, dependency audit and a manual role-based smoke test pass. Document skipped tests and why. Production readiness additionally requires a live deployment smoke test, monitoring, backups/restore verification and rollback rehearsal.
