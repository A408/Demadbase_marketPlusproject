# MarketPulse — High-Level Design (HLD)

**Document version:** 1.0  
**Status:** Proposed architecture  
**Technology:** MERN (MongoDB, Express.js, React.js, Node.js)

## 1. Purpose

MarketPulse is a B2B sales and marketing intelligence platform. It helps a jewellery-software business identify promising companies, understand their buying interest, manage contacts and sales opportunities, coordinate campaigns, and measure pipeline performance.

This document describes the system boundaries, major components, responsibilities, data model, security model, and principal workflows. It is a high-level design; implementation details belong in the Low-Level Design (LLD).

## 2. Goals and scope

### Goals

- Maintain a searchable directory of target companies and their contacts.
- Capture activity from a separate public demo website.
- Convert observed activity into a transparent buying-intent score.
- Help sales teams assign, progress, and follow up on leads.
- Help marketing teams create campaigns and measure engagement.
- Give each role dashboards and reports appropriate to its permissions.
- Provide persistent notifications and real-time updates.

### Out of scope for the first release

- Microservices and distributed event streaming.
- Predictive machine-learning models trained on production customer data.
- Automated outreach without human approval.
- Complex multi-tenant billing and subscription management.

The first release uses a modular monolith so the project remains straightforward to develop, test, and deploy. Modules should have clear interfaces so they can be separated later if scale requires it.

## 3. Users and access roles

| Role | Main responsibilities | Data access |
|---|---|---|
| Admin | Manage users and roles; view platform-wide operations and analytics | All system data |
| Sales Manager | View team pipeline; assign leads; monitor representatives and conversions | Team companies, leads, tasks, and sales analytics |
| Sales Representative | Work assigned accounts and leads; record interactions; complete follow-ups | Assigned companies, contacts, leads, and own tasks |
| Marketing Manager | Build audiences and campaigns; review campaign engagement | Campaigns and permitted company/contact information |

Authorization is enforced by the backend on every protected request. Hiding a button in React is not an access-control mechanism. Record ownership and team scope must also be checked.

## 4. System context

MarketPulse contains two user-facing applications:

1. **MarketPulse application:** authenticated workspace for Admin, Sales, and Marketing users.
2. **Demo ERP website:** public sample jewellery ERP website instrumented to send consent-appropriate page and interaction events to MarketPulse.

The public website must never receive internal credentials or direct database access. It sends events to a narrowly scoped tracking endpoint.

## 5. High-level architecture

```mermaid
flowchart TB
    subgraph Clients["Client applications"]
      Admin["Admin / Sales / Marketing workspace\nReact + Vite"]
      Demo["Public demo ERP website\nTracking script"]
    end

    subgraph Server["MarketPulse backend — modular monolith"]
      API["Express REST API"]
      Auth["Authentication + RBAC"]
      Accounts["Company and contact module"]
      Sales["Lead, task and activity modules"]
      Marketing["Campaign module"]
      Intent["Intent scoring service"]
      Analytics["Analytics and reporting service"]
      Notify["Notification service"]
      Socket["Socket.IO gateway"]
    end

    DB[("MongoDB Atlas")]
    Browser["User browser"]
    
    Admin --> API
    Demo --> API
    API --> Auth
    Auth --> Accounts
    Auth --> Sales
    Auth --> Marketing
    Accounts --> DB
    Sales --> DB
    Marketing --> DB
    API --> Intent
    Intent --> DB
    API --> Analytics
    Analytics --> DB
    Sales --> Notify
    Marketing --> Notify
    Notify --> DB
    Notify --> Socket
    Socket --> Browser
```

### Request flow

1. A client sends an HTTPS request to the Express API.
2. Authentication middleware validates the session or access token.
3. Authorization middleware checks role, team scope, and record ownership.
4. The route invokes a controller, which validates input and calls a service.
5. The service applies business rules and reads or writes through Mongoose models.
6. The API returns a consistent response; relevant actions may also create a notification.
7. The notification service persists the notification before emitting it through Socket.IO.

## 6. Major components

| Component | Responsibility |
|---|---|
| React workspace | Role-aware navigation, dashboards, forms, tables, charts, and client-side validation |
| Demo ERP website | Demonstration pages and visitor activity tracking |
| Express API | Versioned REST endpoints, request handling, and response formatting |
| Authentication module | Registration policy, login, logout, token/session lifecycle, password verification |
| Authorization middleware | Role permissions, team scope, and record ownership checks |
| Company module | Company profiles, search, filters, sorting, and pagination |
| Contact module | Contact records linked to companies |
| Lead and task modules | Lead lifecycle, assignment, follow-up tasks, and interaction history |
| Activity module | Validated website and sales activity events |
| Intent service | Idempotent event processing, score calculation, and intent-level classification |
| Campaign module | Campaign setup, audience criteria, target accounts, and campaign outcomes |
| Analytics service | Permission-aware aggregation for dashboards and reports |
| Notification service | Persistent notifications and real-time delivery |
| MongoDB | Durable application data and indexed queries |
| Socket.IO | Authenticated real-time notification channel |

## 7. Core business modules

### 7.1 Company and contact management

Companies are the account-level records. Contacts belong to a company and may be associated with one or more sales activities. Users can search and filter companies by industry, geography, company size, status, owner, and intent level.

### 7.2 Lead management

A lead represents a sales opportunity or a person/account requiring follow-up. The initial lifecycle is:

`New → Contacted → Qualified → Proposal → Negotiation → Converted`

A lead may also be marked `Lost`. Every status transition should record who made the change and when.

### 7.3 Website activity tracking

The demo ERP website sends events such as:

- Homepage viewed
- Product page viewed
- Pricing page viewed
- About or contact page viewed
- Brochure downloaded
- Contact form submitted
- Repeat visit detected

Each event should include a generated event ID, visitor/session identifier, event type, page, timestamp, and limited metadata. Do not collect unnecessary personal data. Public tracking endpoints require validation, rate limiting, and abuse protection.

### 7.4 Buying-intent scoring

The initial rule-based scoring model is deliberately explainable:

| Activity | Points |
|---|---:|
| Homepage view | +5 |
| Product page view | +10 |
| Pricing page view | +20 |
| Brochure download | +15 |
| Contact page or contact enquiry | +30 |
| Repeat visit | +10 |

**Score calculation:** `score = min(100, sum(valid activity points))`

| Score | Intent level |
|---:|---|
| 0–39 | Low |
| 40–69 | Medium |
| 70–100 | High |

The backend owns scoring. Event IDs must be unique so retries do not award points twice. The score should be recalculated or updated safely when events are accepted. The scoring rules are configurable in a later release.

### 7.5 Campaign management

Marketing Managers define campaign details and audience filters. Matching companies can be associated with a campaign through a campaign-account relationship. Campaign reporting can include targeted accounts, engagement, enquiries, generated leads, and conversions.

### 7.6 Analytics

Dashboards should include, where data is available:

- Total companies, contacts, and leads
- High-intent accounts
- Active campaigns
- Converted and lost leads
- Conversion rate
- Estimated revenue pipeline
- Lead-stage distribution
- Intent-level distribution
- Campaign engagement and outcomes
- Sales activity over a selected date range

All metrics must be calculated from persisted data and filtered according to the viewer's permissions. Demo figures must be clearly labelled as sample data.

## 8. Data architecture

The initial MongoDB design uses the following collections:

| Collection | Purpose | Important relationships |
|---|---|---|
| `users` | User identity, role, team, and account state | Referenced by owners, assignees, and creators |
| `companies` | Target account profiles and current intent summary | Company owner references a user |
| `contacts` | People associated with target companies | References a company |
| `leads` | Sales opportunities and lifecycle state | References company, contact, and assigned user |
| `activities` | Website and sales interaction events | References company and optionally contact/user |
| `campaigns` | Marketing campaign definitions | References creator |
| `campaignAccounts` | Companies included in campaigns and their outcomes | References campaign and company |
| `tasks` | Follow-up work and due dates | References assignee, company, and optionally lead |
| `notifications` | Persistent user notifications | References recipient user |

### Relationship overview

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

### Data rules

- Use MongoDB ObjectId references for relationships.
- Add timestamps to operational collections.
- Store password hashes only; never return password hashes from API responses.
- Normalize email addresses and enforce a unique index for user email.
- Enforce a unique index on activity `eventId` for idempotency.
- Index common filters such as company name, industry, owner, intent level, lead status, assignee, due date, and activity time.
- Validate references and enum values at the API/service layer and with schema constraints.
- Use archival or soft-delete policies where historical reporting must remain intact.

## 9. API design

All application APIs are versioned under `/api/v1`. Use JSON requests and responses over HTTPS.

| Area | Example endpoints |
|---|---|
| Authentication | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Users | `GET /users`, `POST /users`, `PATCH /users/:id` |
| Companies | `GET /companies`, `POST /companies`, `GET /companies/:id`, `PATCH /companies/:id` |
| Contacts | `GET /contacts`, `POST /contacts`, `PATCH /contacts/:id` |
| Leads | `GET /leads`, `POST /leads`, `PATCH /leads/:id` |
| Activities | `POST /activities/track`, `GET /companies/:id/activities` |
| Campaigns | `GET /campaigns`, `POST /campaigns`, `GET /campaigns/:id`, `PATCH /campaigns/:id` |
| Tasks | `GET /tasks`, `POST /tasks`, `PATCH /tasks/:id` |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read` |
| Analytics | `GET /analytics/dashboard`, `GET /analytics/sales`, `GET /analytics/marketing` |

List endpoints should support consistent pagination, filtering, and sorting. Validate all query parameters and request bodies. Return consistent error shapes without exposing stack traces or secrets.

## 10. Security and privacy

- Hash passwords with bcrypt or an equivalent password-hashing algorithm.
- Use secure token/session handling; prefer HttpOnly, Secure, SameSite cookies where cookie-based authentication is selected.
- Protect state-changing cookie-authenticated requests against CSRF.
- Enforce RBAC and record-level ownership on the server.
- Do not allow public self-registration to create an Admin account.
- Validate and sanitize inputs; use request-size limits and rate limiting.
- Configure CORS for known application origins.
- Keep secrets in environment variables and provide only placeholder values in `.env.example`.
- Use HTTPS in deployed environments.
- Restrict Socket.IO connections to authenticated users and derive user rooms from verified identity, never a client-supplied user ID.
- Minimize visitor tracking data, define retention rules, and disclose tracking appropriately.
- Record important administrative and sales changes in an audit trail.

## 11. Real-time notifications

When a relevant event occurs:

1. The backend creates a notification record in MongoDB.
2. The Socket.IO server identifies the recipient from the authenticated connection.
3. The server emits the notification to that user's private room.
4. The client updates its notification indicator and list.
5. If the user is offline, the persisted notification is available on the next request.

Persist first, emit second, so transient socket failures do not lose notifications.

## 12. Deployment architecture

```mermaid
flowchart TB
    User["Users and visitors"]
    Web["React workspace + demo website\nVercel or static hosting"]
    API["Node.js / Express API\nPersistent Node host"]
    Socket["Socket.IO on same backend"]
    DB[("MongoDB Atlas")]
    Repo["GitHub repository"]
    User --> Web
    Web -->|HTTPS REST| API
    Web <-->|Authenticated socket| Socket
    API --> DB
    Socket --> DB
    Repo -->|CI/CD deployment| Web
    Repo -->|CI/CD deployment| API
```

Suggested initial hosting:

- React workspace and demo ERP website: Vercel or equivalent static hosting.
- Express API and Socket.IO: a persistent Node.js hosting service.
- Database: MongoDB Atlas.
- Source control and review: GitHub with feature/documentation branches and pull requests.

The API host must support persistent connections for Socket.IO. Configure production environment variables, CORS origins, health checks, logs, and backups before launch.

## 13. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Paginate large lists; index common queries; avoid unbounded activity queries |
| Scalability | Keep modules isolated within the monolith; allow later extraction of high-load services |
| Reliability | Validate inputs, handle errors centrally, persist notifications, and back up the database |
| Security | HTTPS, secure authentication, server-side authorization, validation, and rate limiting |
| Maintainability | Separate routes, controllers, services, models, and validators |
| Usability | Responsive layouts, clear empty/loading/error states, and role-specific navigation |
| Observability | Structured logs, health endpoint, and error monitoring |
| Testability | Unit-test services, integration-test APIs, and test role/ownership boundaries |

## 14. Suggested repository structure

```text
MarketPulse/
├── frontend/                 # React + Vite workspace
├── backend/
│   └── src/
│       ├── config/
│       ├── models/
│       ├── controllers/
│       ├── routes/
│       ├── services/
│       ├── middleware/
│       ├── validators/
│       ├── utils/
│       ├── jobs/
│       ├── app.js
│       └── server.js
├── demo-website/             # Public jewellery ERP demo and tracker
├── docs/
│   ├── HLD.md
│   ├── LLD.md
│   ├── ER-Diagram.md
│   └── API-Documentation.md
├── .env.example
├── .gitignore
└── README.md
```

## 15. Delivery phases

1. **Foundation:** repository setup, UI shell, database connection, environment configuration.
2. **Identity and access:** authentication, roles, protected routes, and ownership rules.
3. **Core CRM:** companies, contacts, leads, assignments, and tasks.
4. **Tracking and intent:** demo website events, activity history, deduplication, and intent scoring.
5. **Marketing and analytics:** campaigns, target accounts, dashboards, and reports.
6. **Notifications:** persisted notifications and authenticated Socket.IO delivery.
7. **Quality and release:** automated tests, security review, documentation, deployment, and demo.

## 16. Key architecture decisions

| Decision | Rationale |
|---|---|
| Modular monolith | Lower operational complexity for the first release while preserving module boundaries |
| REST API | Simple, well-understood interface between React clients and backend |
| MongoDB + Mongoose | Flexible document model for account, activity, and campaign data |
| Backend-owned intent scoring | Prevents clients from manipulating scores and keeps rules consistent |
| Persistent notifications | Supports users who are offline when an event occurs |
| Separate demo website | Demonstrates visitor tracking without exposing the internal workspace |
| Server-side RBAC | Protects data even when clients are modified or API calls are made directly |

---

**Architecture status:** This HLD is the proposed baseline for implementation. Update it through pull requests as requirements and implementation decisions evolve.
