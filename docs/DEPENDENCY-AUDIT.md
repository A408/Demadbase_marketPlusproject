# Dependency Audit — 9 December 2026

## Current result

<badge>CI verified</badge>

The latest full pull-request CI audit after PR #56 reported:

| Severity | Findings |
|---|---:|
| Critical | 0 |
| High | 0 |
| Moderate | 0 |
| Low | 0 |
| **Total** | **0** |

CI run: https://github.com/A408/Demadbase_marketPlusproject/actions/runs/48359055496

The run performed a clean `npm ci`, executed the backend and client tests, and built the client and demo site. The audit step is informational and continues the workflow so dependency findings are visible without hiding test/build results.

## Remediation history

The initial audit identified 14 findings (4 critical, 5 high, 5 moderate). Major-version changes were separated into independently reviewed PRs:

- PR #51 — Mongoose 9, including Mongoose 9 update-pipeline compatibility.
- PR #52 — Vite 6.4 and Vitest 5.
- PR #53 — Zod 4.
- PR #54 — node-cron 4.
- PR #55 — Socket.IO 4.8.4.
- PR #56 — workspace-level `ws@8.23.1` override and lockfile deduplication to eliminate a nested vulnerable `ws@8.21.3` copy.

Each upgrade passed the repository CI workflow before merge.

## Safe remediation policy

- Regenerate `package-lock.json` with npm; do not hand-edit dependency versions without a reproducible install.
- Keep server/client Socket.IO protocol families compatible.
- Review breaking changes and run the MongoDB-backed test suite before merging major upgrades.
- Do not use `npm audit fix --force` as an automatic remediation.
- Re-run the audit after every dependency or lockfile change.
- Keep secrets, production database URIs and customer data out of audit reports.

## Ongoing requirement

Zero findings is the verified result for the CI lockfile used in the linked run, not a guarantee that future advisories will not appear. Continue automated dependency auditing and update this document whenever the lockfile or audit result changes.
