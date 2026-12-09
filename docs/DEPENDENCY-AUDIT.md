# Dependency Audit — 9 December 2026

## Baseline

The repository CI ran `npm audit --json` against the committed root lockfile after a clean `npm ci` install.

| Severity | Findings |
|---|---:|
| Critical | 4 |
| High | 5 |
| Moderate | 5 |
| **Total** | **14** |

The audit identified these affected dependency families:

- `mongoose` / transitive `mongodb` driver — critical; the suggested fix is Mongoose 9 (major).
- `vitest`, `@vitest/mocker`, `tinypool`, `vite`, `vite-node`, `esbuild` — critical/high/moderate; the suggested fix is Vitest 5 (major).
- `zod` — high; the suggested fix is Zod 4 (major).
- `node-cron` / `uuid` — moderate; the suggested fix is node-cron 4 (major).
- `socket.io-client`, `engine.io-client`, `ws` — high; npm's suggested Socket.IO client fix is a downgrade to 4.2.0, so this requires compatibility review rather than automatic application.

## Safe remediation policy

This branch runs `npm audit fix --package-lock-only` without `--force`. It can update packages only within the existing declared semver ranges. It does not perform the major upgrades listed above.

After the generated lockfile is reviewed, the full MongoDB-backed backend suite, client tests, and both production builds must pass. Remaining major upgrades will be handled separately, one dependency family at a time, with migration review and tests.

Never commit credentials, production database URIs, or customer data in an audit report.
