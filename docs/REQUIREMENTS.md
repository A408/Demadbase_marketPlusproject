# MarketPulse — Software Requirements Specification

**Version:** 1.0  
**Status:** Implementation baseline; verify each acceptance item against the current implementation and test suite before release  
**Product:** MarketPulse — B2B Sales & Marketing Intelligence Platform  
**Architecture:** MERN modular monolith

## 1. Introduction

### 1.1 Purpose

This document defines the functional and non-functional requirements for MarketPulse. It is the baseline for implementation, testing, and acceptance.

### 1.2 Product vision

MarketPulse helps a jewellery ERP software provider identify potential B2B customers, understand their interest through website activity, coordinate sales follow-up, run marketing campaigns, and measure business performance.

### 1.3 Intended users

- Admin
- Sales Manager
- Sales Representative
- Marketing Manager
- Anonymous visitor to a configured customer website, subject to consent

### 1.4 Definitions

| Term | Meaning |
|---|---|
| Account / Company | A target business organization |
| Contact | A person associated with a company |
| Lead | A sales opportunity requiring qualification or follow-up |
| Activity | A website or sales interaction event |
| Intent score | Rule-based estimate of a company's buying interest |
| Campaign | A marketing initiative targeting selected companies |
| RBAC | Role-based access control |

## 2. Product scope

### Included in the first release

1. Secure authentication and role-based access.
2. Company and contact management.
3. Lead assignment and lifecycle tracking.
4. Tasks and follow-up management.
5. Consent-aware activity tracking from configured customer websites.
6. Explainable buying-intent scoring.
7. Marketing campaign management.
8. Role-aware dashboards and analytics.
9. Persistent notifications with real-time delivery.
10. API and project documentation.

### Deferred / optional

- Predictive AI scoring trained on historical outcomes.
- AI-generated campaign copy and sales recommendations.
- Multi-tenant subscription billing.
- Automated email/WhatsApp outreach.
- Microservices and distributed event streaming.

## 3. User roles and permissions

| Capability | Admin | Sales Manager | Sales Rep | Marketing Manager |
|---|---:|---:|---:|---:|
| Manage users and roles | Full | No | No | No |
| View all companies | Yes | Team scope | Assigned scope | Permitted audience scope |
| Create/edit companies | Yes | Team scope | Assigned scope, subject to policy | No |
| Manage contacts | Yes | Team scope | Assigned scope | Read permitted campaign contacts |
| Create and assign leads | Yes | Team | No; update assigned leads | No |
| Update lead status | Yes | Team | Assigned leads | No |
| Manage tasks | All | Team | Own/assigned | Campaign-related tasks if enabled |
| Manage campaigns | Yes | Read-only or configured | No | Full |
| View sales analytics | All | Team | Own performance | No |
| View marketing analytics | All | Optional read | No | Campaign scope |
| View system-wide analytics | Yes | No | No | No |

**Security requirement:** every permission is checked by the backend, including team and record ownership. Frontend visibility alone is insufficient.

## 4. Functional requirements

### FR-01 — Authentication

- The system shall allow authorized users to sign in and sign out.
- The system shall verify passwords using a secure password hash.
- The system shall expose the current authenticated user's profile and role.
- Protected endpoints shall reject unauthenticated requests.
- Public registration shall not allow a user to self-assign the Admin role.
- The system shall support account activation/deactivation by an authorized Admin.

**Acceptance:** invalid credentials are rejected; protected routes reject missing/invalid credentials; deactivated accounts cannot authenticate.

### FR-02 — User and role administration

- Admin shall create, view, update, activate, and deactivate users.
- Admin shall assign one of the supported roles.
- Admin shall optionally associate sales users with a team or manager.
- Password hashes and secrets shall never be included in API responses.

**Acceptance:** non-admin roles cannot call user-administration write endpoints.

### FR-03 — Company management

- Authorized users shall create and view companies within their scope.
- Company records shall support name, website, industry, location, employee range, annual revenue range, status, owner, and intent summary.
- Users shall search, filter, sort, and paginate company lists.
- Company detail shall show related contacts, leads, activities, and campaign membership.

**Acceptance:** list queries enforce the caller's access scope and use bounded pagination.

### FR-04 — Contact management

- Authorized users shall create, view, and update contacts.
- Each contact shall be associated with a company.
- Contact records may include name, email, phone, designation, and source.
- Contact list endpoints shall support search and pagination.

### FR-05 — Lead management

- Authorized users shall create leads and associate them with a company and optional contact.
- Managers/Admins shall assign leads to eligible sales representatives.
- Lead status shall support New, Contacted, Qualified, Proposal, Negotiation, Converted, and Lost.
- The system shall retain status-change metadata and lead notes.
- Sales representatives shall only access leads within their assigned scope.

### FR-06 — Task and follow-up management

- Users shall create tasks with title, description, due date, priority, assignee, and optional company/lead association.
- Users shall update task status.
- Managers shall view team tasks; representatives shall view their permitted tasks.
- Overdue and upcoming tasks shall be visible in dashboards.

### FR-07 — Visitor activity tracking

- A configured customer website may send supported, consent-authorized activity events to the public tracking endpoint.
- Events shall contain a unique event ID, visitor/session ID, event type, page, timestamp, and bounded metadata.
- The API shall validate event types and payload size.
- Duplicate event IDs shall not be counted twice.
- Tracking shall not expose internal APIs, credentials, or database access.
- Tracking data collection and retention shall follow the site's disclosed privacy practices.

### FR-08 — Buying-intent score

Initial configurable rule values:

| Event | Points |
|---|---:|
| Homepage view | 5 |
| Product page view | 10 |
| Pricing page view | 20 |
| Brochure download | 15 |
| Contact page / enquiry | 30 |
| Repeat visit | 10 |

- The backend shall calculate the score from accepted events.
- Score shall be capped at 100.
- Intent levels shall be Low (0–39), Medium (40–69), and High (70–100).
- Duplicate events shall not increase the score.
- The company detail page shall show the score and activity explanation.

### FR-09 — Campaign management

- Marketing Managers shall create, update, activate, pause, and complete campaigns.
- Campaigns shall define audience criteria and date range.
- Authorized users shall associate eligible companies with campaigns.
- Campaign reporting shall show targeted accounts, engagement, enquiries, generated leads, and conversions where recorded.

### FR-10 — Dashboards and analytics

- Dashboard metrics shall be derived from persisted records.
- Dashboard views shall respect user role, team, and record scope.
- Metrics shall include companies, contacts, leads by stage, high-intent companies, active campaigns, conversions, pipeline value, and conversion rate where source data exists.
- Charts shall support a selected date range where applicable.
- Empty states shall be displayed when there is no data; fabricated production metrics are prohibited.

### FR-11 — Notifications

- The system shall persist notifications for relevant assignments, status changes, task reminders, and campaign events.
- Authenticated users shall receive real-time notifications through Socket.IO when connected.
- Users shall be able to list notifications and mark them as read.
- Offline users shall see persisted notifications after reconnecting.

### FR-12 — Search, filtering, and pagination

- List endpoints shall support documented filters and stable sorting.
- Pagination shall have a default and maximum page size.
- Invalid filter values shall return a validation error.
- Queries shall not return records outside the user's authorization scope.

## 5. Non-functional requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Security | HTTPS in deployed environments; secure authentication and server-side authorization |
| NFR-02 | Privacy | Collect only necessary visitor data and document retention |
| NFR-03 | Performance | Paginate lists and index frequent query fields |
| NFR-04 | Reliability | Centralized error handling; persist notifications before socket emission |
| NFR-05 | Maintainability | Separate routes, controllers, services, models, and validators |
| NFR-06 | Scalability | Keep module boundaries clear so services can be extracted later |
| NFR-07 | Accessibility | Keyboard-operable controls, labels, contrast, and clear validation messages |
| NFR-08 | Responsiveness | Core workspace usable on desktop, tablet, and mobile widths |
| NFR-09 | Observability | Structured server logs and health checks |
| NFR-10 | Testability | Unit, integration, and role/ownership authorization tests |

## 6. Data requirements

Initial collections:

- Users
- Companies
- Contacts
- Leads
- Activities
- Campaigns
- CampaignAccounts
- Tasks
- Notifications

Use references for relationships, timestamps for operational records, unique normalized user email, unique activity event IDs, and indexes for common list filters. Detailed fields and indexes are specified in `LLD.md` and `ER-Diagram.md`.

## 7. External interfaces

- React workspace to Express REST API over HTTPS/JSON.
- Consent-aware website tracker to a restricted activity ingestion endpoint.
- React clients to authenticated Socket.IO namespace/connection.
- Express API to MongoDB through Mongoose.
- Optional future AI provider integration must be server-side and secret-managed.

## 8. Business rules

1. A company intent score is an integer between 0 and 100.
2. Intent level is derived from the score thresholds in FR-08.
3. Duplicate event IDs are idempotent.
4. Only authorized managers/Admins may assign leads.
5. Sales representatives can only access assigned or explicitly shared records.
6. Campaign and analytics totals must be based on stored data and selected filters.
7. Admin role assignment is restricted to an existing Admin-controlled workflow.

## 9. Acceptance and release criteria

The first release is acceptable when:

- All four roles can authenticate and see role-appropriate navigation.
- Backend tests prove role and ownership restrictions.
- Company, contact, lead, task, and campaign CRUD workflows function.
- Consent-authorized website events are accepted, validated, and deduplicated.
- Intent scores and levels match the documented rules.
- Dashboard metrics match seeded/test database records.
- Notifications persist and are delivered in real time to authenticated recipients.
- Environment setup and API usage are documented.
- No secrets are committed to the repository.

## 10. Assumptions and open decisions

- The current data model does not yet provide organizationId-based tenant isolation. Treat the deployment as a single-organization workspace until tenant scoping, migration, and cross-tenant authorization tests are implemented and verified.
- Currency, timezone, and data-retention policy must be confirmed before production.
- Visitor identification must use a privacy-reviewed approach; anonymous session tracking is the default assumption.
- Email/SMS notification providers are not required for the first release.
- AI capabilities are optional and must not block the core CRM workflow.
