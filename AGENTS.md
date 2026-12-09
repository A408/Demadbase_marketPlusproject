# MarketPulse repository instructions

## Product scope
This repository is the MarketPulse B2B Sales & Marketing Intelligence Platform. The previous email spam-classifier project is being replaced. Do not add new spam-classifier functionality.

## Engineering rules
- Work on feature branches; do not commit directly to main.
- Build one module at a time and open a pull request for each coherent milestone.
- Use JavaScript ES modules consistently unless a package explicitly requires otherwise.
- Validate all inputs at API boundaries and enforce RBAC/record ownership on the server.
- Never trust client-supplied roles, intent scores, repeat-visit flags, owner IDs, or analytics totals.
- Do not expose password hashes, secrets, refresh tokens, or private visitor data.
- Add tests for every business rule and authorization boundary.
- Keep tracking consent-aware and data-minimal.
- Never commit .env files, secrets, production data, or private customer exports.
- Dashboard figures must be calculated from persisted records, not hardcoded sample totals.
- Keep documentation aligned with shipped behavior; label unfinished modules clearly.

## Required checks
- Install dependencies using the lockfile.
- Run lint and tests for changed packages.
- Run build checks for both React applications.
- Document environment variables and setup steps.
