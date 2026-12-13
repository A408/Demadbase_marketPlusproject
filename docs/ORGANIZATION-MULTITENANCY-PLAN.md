# Organization-level tenancy and intent decay

## Status

Planning and implementation specification for Step 2. This document does not claim that tenant isolation or intent decay has shipped. The feature branch is based on `feat/contact-level-visitor-attribution`.

## Architecture decision

A prospect `Company` is a CRM account. It is not the customer workspace that owns CRM data. Introduce a separate `Organization` aggregate and `OrganizationMembership` records. A user may belong to more than one organization; a membership owns the role and manager relationship within that organization.

The authenticated session must carry the active organization selected from the user's persisted memberships. The server resolves and validates that organization from the session and membership record. A request header or body field must never be sufficient to switch tenants.

## Tenant-owned collections

Add a required `organizationId` reference and supporting indexes to:
- CRM prospect companies, contacts, leads and website activities
- intent snapshots
- campaigns and campaign-account join records
- tasks and automation-generated tasks
- notifications and any organization-scoped settings

Users remain global identities. Roles, active status and manager relationships belong to organization memberships, not to the global identity. Sessions bind to one active organization and must be revoked or revalidated when membership is removed.

## Authorization rules

1. Resolve active organization from the authenticated session and an active membership.
2. Apply `organizationId` to every tenant-owned read, update, delete, aggregate, count, populate lookup and background job.
3. Validate referenced records (company, contact, lead, campaign, task and assignee) against the same organization before writes.
4. Derive organization IDs from trusted server-side membership data; ignore client-supplied tenant IDs.
5. Scope automation, analytics, AI context, intent history and notification delivery to the same organization.
6. Return not-found for records outside the active organization to avoid confirming their existence.
7. Keep platform administration separate from organization-level administration.

## Migration strategy

Use a controlled, idempotent migration:
1. Create one Organization for each existing legacy workspace (not one per prospect Company).
2. Create an owner membership for each existing administrator and memberships for existing users according to the legacy workspace relationship.
3. Backfill organizationId on each tenant-owned record using the owning user or its parent record's organization.
4. Verify there are no unassigned or cross-organization references.
5. Create/verify indexes, then enable required-field validation and strict tenant filters.
6. Do not delete or rewrite existing business records. Provide a dry-run report and fail closed on ambiguous ownership.

The migration must not infer that every prospect Company is a tenant. If the current production data contains more than one legacy workspace or ambiguous ownership, require an explicit mapping file rather than guessing.

## Intent-score decay

Use time-decayed event contributions instead of a permanent lifetime sum. Store each activity's original event weight and calculate its current contribution using a documented half-life. Recalculate on reads/ingestion and via a scheduled sweep so scores naturally decline even when no new events arrive. Keep raw activity history for audit; do not mutate historical events. Persist a score snapshot with its calculation timestamp and expose the decay policy in the UI/API.

Proposed initial policy for review: 30-day half-life, with contribution = event points * 0.5 ^ (ageDays / 30). Continue to cap the displayed score at 100 and use the existing Low/Medium/High bands. Validate with tests at age 0, 30, 60 and 90 days before enabling.

## Required verification

- Two-organization integration tests prove cross-tenant reads, writes, counts, aggregates, populated references, notifications and background jobs are isolated.
- A user with memberships in two organizations cannot switch by forging request data and can switch only through a validated session action.
- Removing a membership invalidates active sessions for that organization.
- Migration dry-run reports missing and ambiguous relationships; rerunning the migration is safe.
- Intent-decay unit tests cover half-life math, future timestamps, missing timestamps, score caps and band transitions.
- Full backend unit/integration tests, browser E2E tests, frontend production builds and backend Docker build pass.

## Delivery sequence

1. Tenant identity, memberships and session-bound active organization.
2. Backfill/migration and strict tenant-scoped data access across every API.
3. Tenant isolation tests, analytics/AI/automation/notification audit and security review.
4. Time-decayed intent scoring and scheduled recalculation.
5. Documentation and setup updates; open a PR for review.

Do not merge or deploy this work as part of this implementation unless separately approved.


## Migration inventory command

A read-only production-data inventory is available before any mapping is selected:

```bash
cd backend
npm run organization:migration:report
```

It reports document counts and records missing `organizationId` for each tenant-owned collection. It does not create organizations, assign memberships, modify CRM records, or create indexes. Review the output and prepare an explicit mapping before writing any migration. The command intentionally does not infer tenants from prospect companies or global user roles.
