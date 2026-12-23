# MarketPulse — Version 1 Release Checklist

**Target version:** `v1.0.0`  
**Audit date:** 14 December 2026  
**Status:** Not released. Do not create the public v1.0.0 tag until every blocking item below is verified.

## Current product scope

The intended v1 product is the MarketPulse B2B workspace: authentication and role management, companies/accounts, contacts, leads and pipeline, consent-aware website activity, buying intent, campaigns, tasks, notifications/realtime delivery, analytics, and the role-aware read-only AI Copilot.

The standalone sample jewellery website is not part of the current product. The public landing page and Product Tour are delivered by the main client.

## Blocking gates

- [ ] **Organization security:** decide the tenant model; add and backfill organization ownership; scope every read/write query and background job; test cross-organization access denial. Until complete, describe the system as single-organization only.
- [ ] **Contact attribution:** complete the open contact-level visitor attribution work, including consent, link lifecycle, and attribution tests.
- [ ] **CI:** all required GitHub checks must pass on the exact release candidate commit. Resolve the stale Vercel public-demo project check rather than treating it as a source-code success.
- [ ] **Role acceptance:** run authenticated API and browser workflows for Admin, Sales Manager, Sales Representative, and Marketing Manager. Verify forbidden operations at the API boundary.
- [ ] **AI Copilot:** verify the configured Groq key, `openai/gpt-oss-120b` model access, streamed authenticated response, role-specific context, timeout and missing-key behavior in production.
- [ ] **Production operations:** verify frontend and API deployment commits, readiness, backup/restore, monitoring, rollback, and single-instance scheduler/rate-limit constraints.
- [ ] **Privacy and tracking:** verify consent rejection sends no event, consent acceptance sends only permitted fields, and retention/deletion behavior matches the published policy.
- [ ] **Documentation:** reconcile HLD, LLD, ERD, API, requirements, runbook, and README against the final code and deployment.

## Release-candidate validation

Run from a clean checkout on the candidate commit:

```bash
npm ci
npm test
npm run build
npm run test:integration
npm run test:e2e
npm audit
```

Run integration/E2E tests only against an isolated disposable database. Record the actual command output and CI run links; do not copy old test totals into a new release report.

## Tag and publish after approval

After all blocking gates pass and the release commit is on `main`:

1. Create an annotated Git tag named `v1.0.0` on the exact approved commit.
2. Publish a GitHub Release titled **MarketPulse v1.0.0** using that tag.
3. Include a concise feature summary, migration/upgrade notes, known limitations, test evidence, and deployment commit references.
4. Confirm the tag resolves to the approved commit and the release page is public.
5. Keep the release immutable; use a new patch version for subsequent fixes.

Example commands for a maintainer with repository write access:

```bash
git checkout main
git pull --ff-only
git tag -a v1.0.0 -m "MarketPulse v1.0.0"
git push origin v1.0.0
```

Then create the GitHub Release from tag `v1.0.0`.

## Current audit result

The codebase and deployment history show substantial working functionality, but the organization-level tenant isolation gate is not complete. The contact-attribution work and several production acceptance checks also remain open. Therefore, **v1.0.0 is a target version, not a published release**.
