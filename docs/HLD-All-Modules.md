# MarketPulse — Complete Module-wise High-Level Design

> **Implementation alignment — 14 December 2026**
>
> This document was originally written as a proposed design. The standalone sample jewellery ERP/demo website described in the historical sections has since been removed; the public landing page and Product Tour are part of the main MarketPulse client. References below to a separate demo site are historical design context, not a currently deployed application.
>
> Website activity is collected through the current consent-aware tracking integration for configured websites. The current schemas do **not** provide organizationId-based tenant isolation. The application must be treated as a single-organization workspace until tenant-scoped schema migration, query enforcement, and cross-tenant authorization tests are completed.
>
> This note takes precedence over conflicting historical statements in this design. See [RELEASE-V1-CHECKLIST.md](RELEASE-V1-CHECKLIST.md) and [IMPLEMENTATION-STATUS.md](IMPLEMENTATION-STATUS.md) for release gates.

**Document version:** 2.0  
**Status:** Historical proposed architecture baseline. Read the implementation-alignment note below before using this document for release decisions.  
**Technology:** MERN (MongoDB, Express.js, React.js, Node.js)  
**Architecture style:** Modular monolith with REST APIs and Socket.IO

## 1. Document purpose

This document describes the high-level design of the complete MarketPulse application across all eight required modules. It translates the project requirements into a system architecture: module boundaries, responsibilities, users, data ownership, major workflows, integrations, and quality/security expectations.

This is a design-level document. Detailed Mongoose field definitions, class/function designs, validation schemas, and exact implementation logic belong in the LLD and API documentation.

## 2. Product overview

MarketPulse is a B2B sales and marketing intelligence platform for a business selling ERP software to jewellery manufacturers, wholesalers, and retailers. It centralizes target companies, contacts, leads, website engagement, buying intent, campaigns, analytics, tasks, and notifications.

The intended business flow is:

1. Admin provisions users and roles.
2. Companies and their contacts are maintained as target accounts.
3. Sales users manage leads, ownership, notes, and follow-ups.
4. A separate demo ERP website records permitted visitor activity.
5. The backend converts accepted activity into an explainable intent score.
6. Marketing creates campaigns for companies matching audience criteria.
7. Tasks and notifications help teams act on important events.
8. Role-aware dashboards report actual stored business data.

The product is an educational implementation of core B2B account-based marketing and go-to-market concepts. It is not intended to reproduce every feature of a commercial platform.

## 3. Scope and design principles

### 3.1 Included in the core release

- Eight functional modules described in this document.
- Four roles: Admin, Sales Manager, Sales Representative, and Marketing Manager.
- React workspace plus a separate public demonstration ERP website.
- Express REST API, MongoDB/Mongoose persistence, JWT-based authentication, and Socket.IO notifications.
- Rule-based intent scoring, campaign audience filtering, and database-backed analytics.
- Responsive UI, server-side pagination, validation, and API testing.

### 3.2 Optional future extensions

- AI-powered account summaries and sales assistant.
- Natural-language company search.
- Advanced intent scoring using recency, frequency, company size, and conversion history.
- AI campaign content generation.
- Commercial-grade anonymous visitor identification, IP-based company enrichment, external email delivery, and advertising integrations are not part of the required initial implementation.

### 3.3 Architecture principles

1. **Modular monolith:** one backend deployment with clearly separated business modules.
2. **Backend is authoritative:** authorization, lead transitions, event validation, scoring, and analytics access rules are enforced server-side.
3. **Single source of truth:** MongoDB stores business records; dashboards do not hardcode operational metrics.
4. **Traceability:** important sales changes and website events have actor/time context.
5. **Least privilege:** users only access records allowed by role, team scope, and ownership.
6. **Incremental delivery:** implement and test one module at a time using documented interfaces.
7. **Privacy-aware tracking:** collect only the visitor/session information needed for the educational demonstration.

## 4. Users, roles, and access model

| Role | Primary purpose | High-level permissions |
|---|---|---|
| Admin | Operate and configure the platform | Manage users and roles; view all companies, leads, campaigns, and system-wide analytics; manage settings |
| Sales Manager | Lead a sales team | View team accounts and leads; assign companies/leads; manage representatives; monitor conversions and sales analytics |
| Sales Representative | Work assigned opportunities | View assigned companies and leads; inspect activity; update lead status; record notes/interactions; manage follow-up tasks |
| Marketing Manager | Plan and measure campaigns | Create campaigns; define audiences; select eligible companies; monitor campaign performance and marketing analytics |

### 4.1 Authorization rules

- Every protected backend request must authenticate the caller and authorize the requested action.
- Frontend route guards and hidden navigation improve usability but do not replace backend authorization.
- Sales Manager access is limited to the manager's team scope.
- Sales Representative access is limited to assigned records and permitted related data.
- Marketing Manager access is limited to campaign functions and the company/contact information needed for audience planning.
- Admin access is platform-wide.
- Public demo tracking endpoints are narrowly scoped and must not expose internal workspace APIs.
- Public registration must never allow a user to self-assign the Admin role.

## 5. System context and deployment units

MarketPulse has two client applications and one backend application.

### 5.1 Client applications

**A. MarketPulse Workspace**
- React application for authenticated Admin, Sales, and Marketing users.
- Contains role-aware navigation, dashboards, lists, detail views, forms, charts, tasks, and notifications.
- Communicates with the backend through HTTPS REST APIs.
- Connects to Socket.IO for authenticated real-time notifications.

**B. Demo Jewellery ERP Website**
- Public demonstration site for the fictional ERP provider.
- Contains Home, Product, Pricing, About, Contact, and Brochure Download experiences.
- Includes a small tracking client that sends defined activity events to a public tracking endpoint.
- May use a demonstration form to associate a visitor with a simulated company identity.
- Never connects directly to MongoDB and never receives internal access tokens or secrets.

### 5.2 Backend application

A Node.js/Express modular monolith containing:
- API routing and request validation.
- Authentication and role/ownership authorization.
- Eight business modules and shared services.
- Mongoose persistence and MongoDB aggregation.
- Intent scoring and notification orchestration.
- Socket.IO gateway.

### 5.3 External infrastructure

- MongoDB Atlas or local MongoDB for persistence.
- GitHub for source control and pull-request review.
- Postman for REST API verification.
- Vercel or equivalent static hosting for React clients.
- Persistent Node.js hosting for Express and Socket.IO.

## 6. Overall high-level architecture

```mermaid
flowchart TB
  subgraph Clients["Client layer"]
    Workspace["MarketPulse Workspace\nReact + React Router"]
    Demo["Demo Jewellery ERP Website\nPublic pages + tracking client"]
  end

  subgraph Backend["MarketPulse Backend — Modular Monolith"]
    Gateway["Express API Gateway / Routes"]
    Auth["1. Authentication & User Management"]
    Accounts["2. Company & Account Management"]
    CRM["3. Contact & Lead Management"]
    Tracking["4. Website Activity & Visitor Tracking"]
    Intent["5. Buying Intent Scoring Engine"]
    Campaign["6. Marketing Campaign Management"]
    Analytics["7. Analytics Dashboard"]
    Work["8. Tasks & Notifications"]
    Socket["Socket.IO Gateway"]
  end

  DB[("MongoDB")]
  Workspace -->|"HTTPS REST + JWT"| Gateway
  Demo -->|"HTTPS tracking events"| Gateway
  Gateway --> Auth
  Gateway --> Accounts
  Gateway --> CRM
  Gateway --> Tracking
  Gateway --> Intent
  Gateway --> Campaign
  Gateway --> Analytics
  Gateway --> Work
  Auth --> DB
  Accounts --> DB
  CRM --> DB
  Tracking --> DB
  Intent --> DB
  Campaign --> DB
  Analytics --> DB
  Work --> DB
  Work --> Socket
  Socket -->|"Private authenticated events"| Workspace
  Tracking -->|"Accepted activity"| Intent
  Intent -->|"Score / intent-level change"| Work
  CRM -->|"Lead / assignment / status events"| Work
  Campaign -->|"Campaign milestone events"| Work
```

### 6.1 Standard request processing

1. The client sends an HTTPS request to an API route.
2. Request-size, rate-limit, and input-validation controls run as appropriate.
3. Authentication middleware validates the JWT/session.
4. Authorization middleware checks role, team scope, and record ownership.
5. The route calls a controller; the controller delegates business rules to a service.
6. The service reads or writes data through Mongoose models and, where needed, invokes another module through a defined service interface.
7. The API returns a consistent success or error response.
8. Important business events may trigger persistent notification creation and subsequent Socket.IO delivery.

### 6.2 Module interaction rule

Modules must not duplicate another module's business rules. For example, the Activity module accepts and stores valid events, while the Intent module owns score calculation. The Analytics module reads persisted records and aggregates them; it does not independently invent lead or campaign state.

## 7. Module 1 — Authentication and User Management

### 7.1 Objective

Provide secure user identity, login/logout, profile management, password changes, and role-based access for the MarketPulse workspace.

### 7.2 Main actors

- Admin: creates, updates, disables, and assigns roles to user accounts.
- All authenticated users: log in, log out, view/update permitted profile details, and change their password.

### 7.3 Functional scope

- User registration according to the chosen controlled registration policy.
- User login and logout.
- Password hashing using bcrypt.
- JWT-based authentication.
- Protected React routes and protected backend APIs.
- Role-based authorization.
- User profile management.
- Password change.
- Admin user and role management.

### 7.4 High-level components

| Component | Responsibility |
|---|---|
| Authentication pages | Login and permitted registration UI |
| Profile pages | Display and update permitted profile fields |
| User management UI | Admin user list, create/edit, role assignment, activation state |
| Auth routes/controllers | Accept login/logout/profile/user-management requests |
| Auth service | Verify credentials, hash passwords, issue/revoke or expire tokens |
| Auth middleware | Validate identity and attach trusted user context |
| RBAC middleware | Check role and resource scope |
| User model | Store identity, password hash, role, and account state |

### 7.5 Main flow: login

1. User submits email and password.
2. Backend validates input and finds the account.
3. Password hash is verified.
4. Disabled or invalid accounts are rejected with a safe error.
5. Backend issues the configured JWT/session.
6. React stores/uses authentication according to the selected secure token strategy.
7. Protected routes load the user's permitted workspace.

### 7.6 Main flow: Admin creates a user

1. Admin opens User Management.
2. Backend verifies Admin role.
3. Admin submits user details and permitted role.
4. Backend validates uniqueness and role value, hashes the initial password or uses a secure invitation flow, then saves the user.
5. The new user can sign in according to account status.

### 7.7 Security and data ownership

- Never store or return plaintext passwords.
- Never trust a role supplied by an untrusted client.
- Never permit public registration to create Admin users.
- Validate account status on protected requests.
- Protect token/session lifecycle and keep secrets in environment variables.
- Admin-only user-management APIs must be checked server-side.

### 7.8 Outputs and dependencies

**Outputs:** authenticated user context, role, profile, and user-management records.  
**Dependencies:** all protected modules depend on this module's identity and authorization services.

## 8. Module 2 — Company and Account Management

### 8.1 Objective

Maintain a centralized, searchable database of potential customer companies (accounts).

### 8.2 Main actors

- Admin: view and manage all companies.
- Sales Manager: view team accounts and coordinate ownership.
- Sales Representative: view and work permitted assigned accounts.
- Marketing Manager: view permitted account attributes for campaign audience planning.

### 8.3 Company information

| Field | Meaning |
|---|---|
| Company Name | Business name |
| Website | Company website |
| Industry | Business industry |
| Location | City/country |
| Employee Count | Approximate employee strength |
| Annual Revenue | Estimated annual revenue |
| Company Size | Small, Medium, Large |
| Status | Prospect, Customer, Inactive |
| Intent Score | Backend-calculated score |
| Created At | Record creation timestamp |

### 8.4 Functional scope

- Add, list, view, update, delete/archive company records.
- Search by company name.
- Filter by industry, location, company size, and status.
- Sort by intent score and revenue.
- Backend pagination.
- Company detail view with contacts, leads, activities, tasks, and intent breakdown as permitted.

### 8.5 High-level components

| Component | Responsibility |
|---|---|
| Company list page | Searchable, filterable, sortable, paginated account list |
| Company form | Create/edit company profile |
| Company detail page | Account profile and related business timeline |
| Company API/controller | Validate and expose account operations |
| Company service | CRUD, query construction, ownership checks |
| Company model | Persist account attributes and current intent summary |

### 8.6 Main flow: create company

1. Authorized user opens Add Company.
2. React validates required fields for usability.
3. API validates fields, role, and duplicate policy.
4. Company service saves the company.
5. The company appears in the listing after the next successful query/cache refresh.
6. Related contacts, leads, and activities can reference the company.

### 8.7 Design rules

- Company records are the account-level anchor for CRM, tracking, intent, and campaigns.
- Intent score is maintained by the backend scoring service, not manually typed by the client.
- Related records must reference a valid company.
- Deletion/archive behavior must preserve historical reporting where required.
- Search/filter/sort/pagination must operate on backend data, not only the currently loaded page.

### 8.8 Outputs and dependencies

**Outputs:** company profiles, account search results, and account context.  
**Dependencies:** Contact/Lead, Activity/Tracking, Intent, Campaign, Tasks, and Analytics modules.

## 9. Module 3 — Contact and Lead Management

### 9.1 Objective

Manage people associated with target companies and sales opportunities that representatives must progress.

### 9.2 Contact scope

- Add, edit, and delete contacts.
- View contacts belonging to a company.
- Search contacts.
- Store first name, last name, email, phone, designation, company reference, and creation timestamp.

A company may have multiple contacts. Example: a jewellery company may have a CEO, Marketing Manager, and IT Manager as separate contacts.

### 9.3 Lead scope

- Create a lead and associate it with a company.
- Optionally associate it with a contact.
- Assign the lead to a Sales Representative.
- Update lead status.
- Add notes and interactions.
- Schedule follow-ups.
- Track conversion.

Required lead stages:

`New → Contacted → Qualified → Proposal → Negotiation → Converted`

A lead may also move to `Lost`.

### 9.4 Main actors

- Sales Representative: work assigned leads, record notes, update status, and schedule follow-ups.
- Sales Manager: view team leads and assign/reassign leads.
- Admin: platform-wide oversight.
- Marketing Manager: access only the lead/campaign outcome information permitted by policy.

### 9.5 High-level components

| Component | Responsibility |
|---|---|
| Contact list/form | Contact search and CRUD |
| Company contacts panel | Contacts scoped to a selected company |
| Lead list/board | Leads with filters and status grouping |
| Lead detail page | Company/contact context, status, notes, activity, and follow-ups |
| Assignment UI | Manager assignment/reassignment |
| Contact/Lead APIs | Request handling and validation |
| CRM services | Relationship checks, lifecycle rules, assignment, and notes |
| Contact/Lead models | Persist contacts and sales opportunities |

### 9.6 Main flow: lead creation and assignment

1. Authorized sales user selects a company and, where applicable, a contact.
2. User enters lead details.
3. Backend verifies company/contact relationships and assignment permissions.
4. Lead is stored with initial status `New`.
5. Manager assignment is saved when applicable.
6. The assignee receives a persisted notification.
7. The lead appears in the appropriate role-scoped lead list.

### 9.7 Main flow: lead status update

1. Assigned representative opens a lead.
2. Representative selects a permitted next status and submits.
3. Backend validates ownership and status value.
4. Lead is updated and the change is recorded with actor and timestamp.
5. Relevant manager/owner notification is created according to notification rules.
6. Analytics reflects the new state from persisted data.

### 9.8 Design rules

- A lead must reference an existing company.
- If a contact is selected, it must belong to the selected company.
- Only authorized users can assign or change a lead.
- Status values must match the defined lifecycle.
- Notes/interactions should retain author and timestamp.
- Sales Managers see team scope; representatives see assigned scope.

### 9.9 Outputs and dependencies

**Outputs:** contacts, leads, assignments, notes, status history, and conversion outcomes.  
**Dependencies:** Company, Tasks, Notifications, Analytics, and optionally Activity/Intent for account context.

## 10. Module 4 — Website Activity and Visitor Tracking

### 10.1 Objective

Record relevant interactions on a separate demonstration jewellery ERP website and make the activity available to MarketPulse account timelines and scoring.

### 10.2 Demonstration website pages

- Homepage
- Product page
- Pricing page
- About page
- Contact page
- Brochure download option

### 10.3 Events to capture

| Event | Meaning |
|---|---|
| Homepage Visit | Visitor opens homepage |
| Product Page Visit | Visitor views product details |
| Pricing Page Visit | Visitor views pricing |
| Brochure Download | Visitor downloads brochure |
| Contact Form Submission | Visitor submits enquiry |
| Repeated Visit | Visitor returns to demo website |

### 10.4 Activity record concept

Each accepted event contains:
- Company ID or associated visitor ID.
- Event type.
- Visited page.
- Timestamp.
- Session identifier.
- Event identifier for duplicate protection.
- Limited additional event metadata where required.

### 10.5 High-level components

| Component | Responsibility |
|---|---|
| Demo ERP pages | Present the fictional product and calls to action |
| Tracking client | Generate event/session identifiers and submit supported events |
| Public tracking endpoint | Accept only allowed event types and validated payloads |
| Activity controller/service | Validate, associate, and persist events |
| Activity model | Store immutable event history |
| Company activity timeline | Display related events to authorized workspace users |

### 10.6 Main flow: page visit

1. Visitor opens a tracked demo website page.
2. Tracking client identifies the page/event and creates an event ID.
3. Tracking client sends the event to the public tracking endpoint.
4. Backend validates event type, page, session, and payload size.
5. Backend associates the event with a simulated company/visitor identity where available.
6. Backend rejects duplicate event IDs and persists a new event.
7. The accepted event is passed to the Intent service.
8. The event becomes visible in the relevant company timeline.

### 10.7 Main flow: enquiry

1. Visitor submits the demo contact form.
2. Demo site sends enquiry details and a tracking event.
3. Backend validates the submitted fields and records the event.
4. Where the configured workflow allows, the backend creates or links a lead.
5. Relevant sales users can follow up through the CRM module.

### 10.8 Design rules and privacy

- For this educational project, company identity may be simulated or collected through a demonstration form.
- Do not build commercial-grade anonymous visitor identification or IP-based company enrichment as a requirement.
- Do not expose internal APIs or database credentials to the demo site.
- Apply validation, rate limiting, and duplicate event protection.
- Minimize personal data and disclose tracking appropriately.
- Activity history should be append-oriented; corrections should not silently rewrite the original event.

### 10.9 Outputs and dependencies

**Outputs:** validated activity events and company activity timelines.  
**Dependencies:** Company, Intent Scoring, CRM lead creation, Notifications, and Analytics.

## 11. Module 5 — Buying Intent Scoring Engine

### 11.1 Objective

Convert recorded website activities into an explainable company-level measure of buying interest.

### 11.2 Initial scoring rules

| Activity | Points |
|---|---:|
| Homepage Visit | +5 |
| Product Page Visit | +10 |
| Pricing Page Visit | +20 |
| Brochure Download | +15 |
| Contact Form Submission | +30 |
| Repeated Website Visits | +10 |

### 11.3 Classification

| Score | Intent classification |
|---:|---|
| 0–39 | Low Intent |
| 40–69 | Medium Intent |
| 70–100 | High Intent |

The score is capped at 100:

`finalScore = min(100, sum(points for accepted unique events))`

Example: homepage (5) + product (10) + pricing (20) + brochure (15) + enquiry (30) = 80, classified as High Intent.

### 11.4 High-level components

| Component | Responsibility |
|---|---|
| Scoring rules | Map supported event types to configured point values |
| Event processor | Receive accepted activity events and prevent duplicate processing |
| Intent service | Calculate/update score and classification |
| Company intent summary | Store current score and intent level for efficient account display |
| Score breakdown query | Explain the events contributing to the score |
| High-intent trigger | Publish a business event when a company newly reaches High Intent |

### 11.5 Main flow: score update

1. Activity service persists a valid, unique event.
2. Activity service passes the accepted event to the Intent service.
3. Intent service confirms that the event has not already contributed points.
4. The configured points are applied.
5. Score is capped at 100.
6. Intent level is derived from the score range.
7. Company intent summary is updated safely.
8. A score breakdown remains available for company detail views.
9. If the company newly becomes High Intent, a notification event is raised.

### 11.6 Design rules

- Scoring logic belongs on the backend.
- Client-supplied score values must be ignored.
- Unique event IDs or equivalent idempotency keys prevent retry-based double counting.
- Score must never exceed 100 or fall below 0.
- Classification boundaries must match the required ranges.
- The system should preserve enough event history to explain the current score.
- Concurrent event processing must not cause lost updates or duplicate points.

### 11.7 Outputs and dependencies

**Outputs:** current company intent score, classification, breakdown, and high-intent business event.  
**Dependencies:** Activity, Company, Notifications, Campaign audience filtering, and Analytics.

## 12. Module 6 — Marketing Campaign Management

### 12.1 Objective

Allow Marketing Managers to define campaigns, select target companies based on audience criteria, and review campaign outcomes.

### 12.2 Example target audience

- Industry: Jewellery
- Location: India
- Intent Score: greater than or equal to 60
- Company Size: Medium or Large

The platform identifies companies matching the selected criteria.

### 12.3 Campaign information

| Field | Meaning |
|---|---|
| Campaign Name | Campaign title |
| Description | Campaign objective |
| Target Industry | Industry filter |
| Target Location | Geographic filter |
| Minimum Intent Score | Intent threshold |
| Start Date / End Date | Campaign schedule |
| Status | Draft, Active, Completed |
| Created By | Marketing Manager |

### 12.4 Functional scope

- Create, edit, archive/delete campaigns.
- Define target audience filters.
- Select matching companies.
- View companies associated with a campaign.
- Track campaign status.
- View campaign performance.
- Support simulated/recorded engagement for the educational project.

### 12.5 High-level components

| Component | Responsibility |
|---|---|
| Campaign list | Search and view campaigns |
| Campaign form | Campaign details, dates, and audience rules |
| Audience builder | Select industry, location, size, and minimum intent |
| Matching account selector | Preview/select matching company records |
| Campaign detail | Target accounts, engagement, enquiries, and conversions |
| Campaign service | Validate campaign lifecycle and audience criteria |
| CampaignAccount relationship | Link target companies to campaigns and retain outcomes |
| Campaign analytics query | Calculate campaign performance from stored records |

### 12.6 Main flow: create and target a campaign

1. Marketing Manager opens campaign creation.
2. Manager enters campaign details and audience conditions.
3. Backend validates dates, status, and criteria.
4. Audience service queries eligible companies using stored account attributes and current intent.
5. Manager reviews and selects matching companies.
6. Campaign and campaign-account associations are stored.
7. Campaign status is updated as it progresses.
8. Engagement, enquiries, and conversions are associated with campaign accounts where supported.
9. Campaign analytics reports the stored outcomes.

### 12.7 Campaign analytics

- Total targeted companies.
- Total contacts targeted.
- Number of enquiries.
- Number of converted leads.
- Campaign conversion rate.

Email delivery and advertising integrations are not mandatory. Engagement may be simulated or recorded through the demonstration website.

### 12.8 Design rules

- Only Marketing Manager and Admin can create/manage campaigns unless policy is extended.
- Campaign audience selection must use backend company data.
- Campaign-account relationships should preserve which accounts were targeted.
- Campaign metrics must be derived from recorded data, not hardcoded values.
- Date and status rules must be validated server-side.

### 12.9 Outputs and dependencies

**Outputs:** campaign definitions, target account associations, and campaign outcomes.  
**Dependencies:** Company, Intent, Contact, Lead, Activity, Notifications, and Analytics.

## 13. Module 7 — Analytics Dashboard

### 13.1 Objective

Provide role-aware business dashboards using persisted MongoDB records and aggregation pipelines.

### 13.2 Required dashboard metrics

| Metric | Meaning |
|---|---|
| Total Companies | Number of registered companies in viewer scope |
| Total Contacts | Number of contacts in viewer scope |
| Total Leads | Number of leads in viewer scope |
| High Intent Accounts | Companies classified as High Intent |
| Active Campaigns | Campaigns currently active |
| Converted Leads | Leads with Converted status |
| Conversion Rate | Converted leads divided by the defined lead population |
| Revenue Pipeline | Estimated value of open opportunities |

The exact denominator and date window for conversion rate should be consistently defined in implementation/API documentation.

### 13.3 Required charts

1. Leads by status.
2. Companies by industry.
3. Monthly lead generation.
4. Campaign performance.
5. High-intent companies.
6. Sales representative performance.

### 13.4 High-level components

| Component | Responsibility |
|---|---|
| Dashboard shell | Role-aware dashboard layout and date filters |
| Metric cards | Display aggregate totals |
| Chart components | Render status, industry, monthly, campaign, intent, and representative charts |
| Analytics API | Return metrics and chart-ready datasets |
| Analytics service | Run MongoDB aggregation pipelines |
| Authorization scope builder | Apply Admin/team/assigned-record filters |

### 13.5 Main flow: dashboard load

1. User opens the dashboard.
2. React requests dashboard metrics and chart datasets.
3. Backend authenticates the user and determines data scope.
4. Analytics service executes the required database aggregations.
5. Results are returned in a stable response format.
6. React renders cards and charts with loading, empty, and error states.
7. When underlying records change, the next refresh/query reflects updated database values.

### 13.6 Role-based data scope

- Admin: all platform records.
- Sales Manager: team records and representative performance within that team.
- Sales Representative: assigned companies/leads and own permitted activity.
- Marketing Manager: campaign and audience-related metrics permitted by policy.

### 13.7 Design rules

- Never hardcode live dashboard metrics.
- Use MongoDB aggregation for relevant summaries.
- Apply authorization filters before aggregation.
- Define date ranges and denominators consistently.
- Use pagination or top-N limits for detailed lists.
- Clearly label seeded/demo data as sample data.
- Dashboard charts must represent the same underlying definitions as their metric cards.

### 13.8 Outputs and dependencies

**Outputs:** KPI metrics, chart datasets, and role-scoped reports.  
**Dependencies:** Company, Contact, Lead, Intent, Campaign, Activity, and User data.

## 14. Module 8 — Task Management and Notifications

### 14.1 Objective

Help sales users manage follow-ups and ensure important business events reach the correct users through persistent and real-time notifications.

### 14.2 Task scope

- Create tasks.
- Assign tasks to users.
- Associate tasks with a company or lead.
- Set due dates.
- Update task status.
- Mark tasks complete.
- View pending and overdue tasks.

Required task statuses:
- Pending
- In Progress
- Completed
- Overdue

Overdue may be derived from an incomplete task whose due date has passed, or persisted as a status by a scheduled process; the implementation must choose one consistent approach.

### 14.3 Notification triggers

Create notifications when:
1. A company is identified as High Intent.
2. A new lead is assigned.
3. A follow-up task is approaching its due date.
4. A lead changes status.
5. A campaign reaches its target.

### 14.4 High-level components

| Component | Responsibility |
|---|---|
| Task list/form | Create, filter, assign, and update tasks |
| Task detail | Show due date, status, linked company/lead, and assignee |
| Task service | Validate assignment, links, due dates, and status |
| Reminder process | Identify tasks approaching due date |
| Notification center | List, read, and review notifications |
| Notification service | Persist notifications and determine recipients |
| Socket.IO gateway | Deliver notifications to authenticated private user rooms |

### 14.5 Main flow: task creation

1. Authorized user creates a task and selects assignee, due date, and related company/lead.
2. Backend validates the assignee and related records.
3. Task is persisted.
4. If assigned to another user, a notification is created.
5. Task appears in the assignee's task list.

### 14.6 Main flow: notification delivery

1. A business module emits a notification-worthy event.
2. Notification service determines the recipient from trusted server-side ownership/assignment data.
3. Notification record is saved in MongoDB.
4. Socket.IO emits the notification to the authenticated user's private room.
5. Workspace updates the notification badge/list.
6. If the user is offline, the persisted notification is available on the next notification API request.

### 14.7 Design rules

- Persist first, emit second.
- Never trust a client-supplied recipient user ID without server-side authorization.
- Socket.IO rooms must be derived from verified identity.
- Users may only read their own notifications, except explicitly authorized administrative views.
- Task assignment and due-date rules must be validated on the backend.
- Reminder processing must avoid repeatedly creating duplicate reminders for the same task/event.

### 14.8 Outputs and dependencies

**Outputs:** tasks, task status, due/overdue views, persisted notifications, and live notification events.  
**Dependencies:** User, Company, Lead, Campaign, Intent, and Socket.IO infrastructure.

## 15. Cross-module business workflows

### 15.1 End-to-end account-to-conversion workflow

```mermaid
flowchart TD
  A["Admin creates user accounts"] --> B["Company account is added"]
  B --> C["Contacts are associated"]
  C --> D["Lead is created and assigned"]
  D --> E["Sales representative follows up"]
  B --> F["Visitor interacts with demo ERP website"]
  F --> G["Activity event is validated and stored"]
  G --> H["Intent score is recalculated"]
  H --> I{"High intent?"}
  I -->|Yes| J["Notification sent to relevant users"]
  I -->|No| K["Continue monitoring account activity"]
  J --> L["Sales team prioritizes account"]
  K --> L
  L --> M["Marketing creates targeted campaign"]
  M --> N["Campaign engagement and enquiries recorded"]
  N --> O["Lead progresses through sales stages"]
  O --> P["Lead converted or marked lost"]
  P --> Q["Analytics dashboards update from database"]
```

### 15.2 Module event ownership

| Business event | Event owner | Downstream consumers |
|---|---|---|
| User created/role changed | Authentication & User Management | Authorization, Admin analytics |
| Company created/updated | Company Management | CRM, Campaigns, Analytics |
| Contact created/updated | Contact & Lead Management | Campaign audience, CRM, Analytics |
| Lead assigned | Contact & Lead Management | Tasks/Notifications, Analytics |
| Lead status changed | Contact & Lead Management | Notifications, Analytics |
| Website activity accepted | Activity Tracking | Intent, Company timeline, Analytics |
| Intent score changed | Intent Scoring | Company detail, Campaign audience, Notifications, Analytics |
| Campaign created/targeted | Campaign Management | Notifications, Analytics |
| Task due/reminder reached | Task Management | Notifications |
| Notification created/read | Notification service | Workspace notification center |

### 15.3 Important consistency boundaries

- The Activity module owns event acceptance and persistence.
- The Intent module owns point calculation and intent classification.
- The CRM module owns lead status and assignment.
- The Campaign module owns campaign lifecycle and campaign-account membership.
- The Analytics module owns read-only aggregation and reporting.
- The Notification service owns notification persistence and delivery.
- A module may request another module's service through a defined internal interface; it must not directly modify another module's collections in an uncontrolled way.

## 16. Data architecture overview

The initial database uses these MongoDB collections:

| Collection | Primary responsibility | Main references |
|---|---|---|
| Users | Identity, role, account state | Referenced as owner, creator, assignee, recipient |
| Companies | Target company/account profile and intent summary | Owner user |
| Contacts | People at target companies | Company |
| Leads | Sales opportunities and lifecycle | Company, optional contact, assigned user |
| Activities | Website and sales activity history | Company, optional contact/user |
| Campaigns | Marketing campaign definitions | Creator user |
| CampaignAccounts | Companies associated with campaigns and outcomes | Campaign, company |
| Tasks | Follow-up work | Assignee, company, optional lead |
| Notifications | User notification history | Recipient user |

### 16.1 Relationship overview

```mermaid
erDiagram
  USER ||--o{ COMPANY : owns
  USER ||--o{ LEAD : assigned_to
  USER ||--o{ TASK : assigned_to
  USER ||--o{ CAMPAIGN : creates
  USER ||--o{ NOTIFICATION : receives
  COMPANY ||--o{ CONTACT : has
  COMPANY ||--o{ LEAD : generates
  CONTACT ||--o{ LEAD : relates_to
  COMPANY ||--o{ ACTIVITY : records
  CAMPAIGN ||--o{ CAMPAIGN_ACCOUNT : targets
  COMPANY ||--o{ CAMPAIGN_ACCOUNT : included_in
  COMPANY ||--o{ TASK : has
  LEAD ||--o{ TASK : followed_up_by
```

### 16.2 Shared data rules

- Use MongoDB ObjectId references for relationships.
- Add timestamps to operational collections.
- Validate references and enum values.
- Index common query fields such as company name, industry, owner, intent level, lead status, assignee, due date, and activity timestamp.
- Enforce unique user email and unique activity event ID.
- Store password hashes only.
- Define archive/soft-delete rules where historical reporting must remain available.
- Keep activity history sufficient to explain intent score and campaign outcomes.

## 17. API boundary overview

All workspace APIs should use a consistent version prefix such as `/api/v1`. Exact endpoint contracts and request/response examples are maintained in API Documentation.

| Module | Representative API capabilities |
|---|---|
| Authentication & Users | Register/login/logout, current user, profile, user administration |
| Companies | List/search/filter, create, details, update, archive |
| Contacts & Leads | Contact CRUD, lead CRUD, assignment, status changes, notes |
| Activity Tracking | Public event ingestion, company activity timeline |
| Intent | Current score, score breakdown, intent summary |
| Campaigns | Campaign CRUD, audience preview, target account membership, performance |
| Analytics | Dashboard KPIs and chart datasets |
| Tasks & Notifications | Task CRUD/status, notification list/read, reminder processing |

API requirements:
- JSON over HTTPS.
- Authentication and authorization on protected endpoints.
- Server-side validation and consistent error formats.
- Backend pagination/filtering/sorting for list APIs.
- Appropriate HTTP status codes.
- No stack traces, password hashes, tokens, or secrets in ordinary responses.
- Public tracking API is separate in permission and rate-limit policy from workspace APIs.

## 18. Frontend architecture

The React workspace should be organized around reusable layouts and module pages.

### 18.1 Shared UI capabilities

- Authentication layout and protected route handling.
- Role-aware application navigation.
- Reusable tables, filters, pagination, forms, dialogs, badges, and empty/loading/error states.
- API client with centralized error handling.
- Shared charts and KPI cards.
- Notification badge and notification center.
- Responsive layout for desktop and smaller screens.

### 18.2 Main pages

| Page | Main module |
|---|---|
| Login / Register | Authentication |
| Dashboard | Analytics |
| Companies | Company Management |
| Company Details | Company + Contacts + Activity + Intent |
| Contacts | Contact Management |
| Leads | Lead Management |
| Campaigns | Campaign Management |
| Campaign Details | Campaign + Campaign Analytics |
| Tasks | Task Management |
| Notifications | Notifications |
| User Management | Authentication & User Management |
| Profile | Authentication & User Management |

### 18.3 Frontend design rule

The frontend presents data and collects user input. It must not be treated as the authority for permissions, intent score, campaign audience eligibility, lead transitions, or dashboard totals.

## 19. Backend architecture and code organization

Suggested backend organization:

```text
backend/
  src/
    config/
    models/
    middleware/
    modules/
      auth/
      users/
      companies/
      contacts/
      leads/
      activities/
      intent/
      campaigns/
      analytics/
      tasks/
      notifications/
    services/
    validators/
    utils/
    jobs/
    sockets/
    app.js
    server.js
```

Each module should own its routes, controller, service, validation, and model where applicable. Shared middleware and utilities should be kept separate. Business logic belongs in services rather than route definitions.

## 20. Security, privacy, and reliability

### 20.1 Security

- Hash passwords with bcrypt.
- Use secure JWT/session handling; keep signing secrets in environment variables.
- Protect private APIs and enforce server-side RBAC and record ownership.
- Validate and sanitize input.
- Rate-limit authentication and public tracking endpoints.
- Configure CORS for known application origins.
- Do not expose sensitive fields in API responses.
- Use HTTPS in deployed environments.
- Restrict Socket.IO to authenticated users and server-derived private rooms.
- Do not permit public Admin self-registration.

### 20.2 Privacy

- Keep demo tracking limited to the educational use case.
- Avoid unnecessary personal data collection.
- Provide appropriate notice for tracked demo interactions.
- Use simulated company identities or explicit demo association rather than attempting commercial identity enrichment.
- Establish retention/deletion rules for visitor activity.

### 20.3 Reliability

- Centralized error handling.
- Validate MongoDB ObjectIds and referenced records.
- Handle missing records and duplicate events.
- Use safe score updates under concurrent event ingestion.
- Persist notifications before socket emission.
- Prevent duplicate reminders.
- Maintain timestamps and important change history.

## 21. Non-functional requirements

| Quality area | High-level requirement |
|---|---|
| Performance | Server-side pagination, useful indexes, bounded analytics queries, and efficient React rendering |
| Security | Authentication, role/ownership checks, validation, rate limiting, and secret management |
| Reliability | Central error handling, duplicate protection, persisted notifications, and backup strategy |
| Usability | Responsive screens, consistent navigation, clear feedback, and role-specific views |
| Maintainability | Module boundaries, reusable components, services, validators, and documented APIs |
| Scalability | Modular monolith initially; module boundaries allow later extraction if justified |
| Testability | Unit tests for services, API integration tests, role/ownership tests, and frontend workflow tests |

## 22. Testing strategy at architecture level

- Authentication: valid/invalid login, password handling, disabled users, unauthorized access.
- Authorization: each role's permitted and forbidden actions; team and ownership boundaries.
- Companies: create/update/archive, search, filters, sorting, pagination.
- Contacts and leads: company/contact relationships, assignment, valid/invalid status changes.
- Tracking: valid events, invalid events, duplicate event IDs, visitor/company association.
- Intent: exact point values, score cap, classification boundaries, duplicate prevention, concurrent updates.
- Campaigns: audience filters, campaign-account links, status/date validation, performance calculations.
- Analytics: totals against seeded records, role-specific data scope, chart aggregation.
- Tasks and notifications: assignment, due/overdue behavior, reminder deduplication, offline notification persistence, socket authorization.
- Frontend: loading, empty, success, validation, and API failure states.

## 23. Deployment view

```mermaid
flowchart TB
  Users["Workspace users and demo visitors"]
  Static["React Workspace + Demo Website\nVercel / static host"]
  API["Node.js + Express API\nPersistent application host"]
  Realtime["Socket.IO Gateway\nSame backend deployment"]
  Mongo[("MongoDB Atlas")]
  Git["GitHub repository"]
  Users --> Static
  Static -->|"HTTPS REST"| API
  Static <-->|"Authenticated socket connection"| Realtime
  API --> Mongo
  Realtime --> Mongo
  Git -->|"CI/CD"| Static
  Git -->|"CI/CD"| API
```

Deployment considerations:
- Host the React workspace and demo site as static frontend applications.
- Host Express and Socket.IO on a service supporting persistent Node.js connections.
- Use MongoDB Atlas or a managed MongoDB deployment.
- Configure environment variables separately for development and production.
- Configure allowed frontend origins, HTTPS, health checks, logging, and backups.
- Never commit real credentials or API keys.

## 24. Implementation sequence

1. **Foundation:** repository structure, React shell, Express server, MongoDB connection, environment configuration.
2. **Module 1:** authentication, users, roles, protected routes, and authorization tests.
3. **Module 2:** company CRUD, search/filter/sort/pagination, and company detail.
4. **Module 3:** contacts, leads, assignments, status lifecycle, notes, and follow-ups.
5. **Module 4:** demo ERP website, tracking client, event ingestion, and activity timeline.
6. **Module 5:** backend intent scoring, classification, idempotency, and score breakdown.
7. **Module 6:** campaign CRUD, audience filters, target accounts, and outcomes.
8. **Module 7:** aggregation APIs, role-aware dashboard metrics, and required charts.
9. **Module 8:** tasks, reminders, persistent notifications, and Socket.IO.
10. **Release:** integration tests, security review, deployment, documentation, and final demonstration.

## 25. Architecture decisions and rationale

| Decision | Rationale |
|---|---|
| MERN stack | Matches the project technology requirement |
| Modular monolith | Keeps deployment and development manageable while separating business responsibilities |
| Separate demo website | Allows visitor tracking without exposing the authenticated workspace |
| REST APIs | Clear interface between React clients and Express modules |
| MongoDB + Mongoose | Supports the defined company, CRM, activity, and campaign collections |
| Backend-owned scoring | Prevents score manipulation and keeps calculations consistent |
| Persisted notifications + Socket.IO | Supports both real-time delivery and offline users |
| Database aggregation | Ensures dashboard values reflect stored records |
| Server-side authorization | Protects data even if frontend controls are bypassed |

## 26. Requirement coverage matrix

| Required project module | HLD section | Primary collections |
|---|---:|---|
| Module 1: Authentication and User Management | 7 | Users |
| Module 2: Company and Account Management | 8 | Companies |
| Module 3: Contact and Lead Management | 9 | Contacts, Leads |
| Module 4: Website Activity and Visitor Tracking | 10 | Activities |
| Module 5: Buying Intent Scoring Engine | 11 | Activities, Companies |
| Module 6: Marketing Campaign Management | 12 | Campaigns, CampaignAccounts |
| Module 7: Analytics Dashboard | 13 | Aggregations across collections |
| Module 8: Task Management and Notifications | 14 | Tasks, Notifications |

## 27. Relationship to other project documents

- **REQUIREMENTS.md:** defines what the system must do and the acceptance expectations.
- **HLD.md:** defines the overall system and module-level architecture.
- **LLD.md:** defines detailed implementation components, schemas, service logic, and processing rules.
- **ER-Diagram.md:** defines collection fields, references, and database relationships.
- **API-Documentation.md:** defines endpoint contracts, request/response examples, and access rules.

When implementation decisions change, update the relevant documents through a reviewed pull request.

---

**Architecture status:** This complete module-wise HLD is the proposed architecture baseline for the MarketPulse implementation.  
**Project:** MarketPulse — Build. Analyze. Prioritize. Convert.
