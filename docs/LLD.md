# MarketPulse — Low-Level Design (LLD)

**Version:** 1.0  
**Related document:** [High-Level Design](./HLD.md)  
**Requirements:** [Software Requirements](./REQUIREMENTS.md)

## 1. Implementation baseline

- Frontend: React + Vite, React Router, Axios, Tailwind CSS, Recharts, Lucide React.
- Backend: Node.js, Express.js, Mongoose, Socket.IO.
- Database: MongoDB Atlas.
- Validation: Zod or Joi at API boundaries.
- Authentication: secure cookie-based session/access-token strategy or a carefully implemented access/refresh-token strategy.
- Testing: Node test runner/Jest or Vitest, Supertest, and React Testing Library.

Use a modular monolith. A module owns its routes, controller, service, model access, validation, and tests. Controllers should remain thin; business rules belong in services.

## 2. Backend component design

| Module | Main files | Responsibilities |
|---|---|---|
| Config | `config/db.js`, `config/socket.js` | Database connection and socket initialization |
| Auth | `auth.routes.js`, `auth.controller.js`, `auth.service.js` | Login, logout, current user, credential verification |
| Users | `user.*` | User lifecycle and role administration |
| Companies | `company.*` | Company CRUD, search, filters, ownership |
| Contacts | `contact.*` | Contact CRUD and company association |
| Leads | `lead.*` | Lead lifecycle, assignment, status history |
| Activities | `activity.*` | Public event ingestion and internal activity timeline |
| Intent | `intent.service.js` | Event scoring, deduplication, score classification |
| Campaigns | `campaign.*` | Campaigns, audience selection, target accounts |
| Tasks | `task.*` | Task lifecycle and reminders |
| Analytics | `analytics.*` | Permission-aware MongoDB aggregations |
| Notifications | `notification.*` | Persistence, read state, socket delivery |

### 2.1 Request pipeline

```text
HTTP request
  -> Express app / security middleware
  -> API router
  -> Authentication middleware (protected routes)
  -> Role + team + ownership authorization
  -> Request validation
  -> Controller
  -> Domain service
  -> Mongoose model / MongoDB
  -> Response serializer
  -> Central error handler (on failure)
```

Middleware order:

1. Request ID and structured logging.
2. Helmet/security headers.
3. CORS allowlist.
4. JSON body parser with size limit.
5. Rate limiting for sensitive/public routes.
6. API routes.
7. Not-found handler.
8. Central error handler.

## 3. Backend folder structure

```text
backend/
├── src/
│   ├── config/
│   │   ├── db.js
│   │   ├── cors.js
│   │   └── socket.js
│   ├── models/
│   │   ├── User.js
│   │   ├── Company.js
│   │   ├── Contact.js
│   │   ├── Lead.js
│   │   ├── Activity.js
│   │   ├── Campaign.js
│   │   ├── CampaignAccount.js
│   │   ├── Task.js
│   │   └── Notification.js
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── companies/
│   │   ├── contacts/
│   │   ├── leads/
│   │   ├── activities/
│   │   ├── campaigns/
│   │   ├── tasks/
│   │   ├── notifications/
│   │   └── analytics/
│   ├── middleware/
│   │   ├── authenticate.js
│   │   ├── authorizeRole.js
│   │   ├── authorizeRecord.js
│   │   ├── validate.js
│   │   └── errorHandler.js
│   ├── jobs/
│   │   └── taskReminder.job.js
│   ├── utils/
│   ├── app.js
│   └── server.js
├── tests/
├── .env.example
└── package.json
```

Each module may use this internal layout:

```text
module-name/
  module.routes.js
  module.controller.js
  module.service.js
  module.validator.js
  module.test.js
```

## 4. Frontend design

### 4.1 Main application layout

- Authentication layout: login and access-denied screens.
- Dashboard layout: persistent sidebar, top navigation, page title, content area.
- Role-aware navigation: show only routes relevant to the current role, while backend authorization remains authoritative.
- Shared components: data table, search/filter bar, metric card, chart card, status badge, modal, form field, empty state, loading skeleton, error state, confirmation dialog.

### 4.2 Frontend structure

```text
frontend/src/
├── assets/
├── components/
│   ├── common/
│   ├── layout/
│   ├── charts/
│   ├── tables/
│   └── forms/
├── layouts/
│   ├── DashboardLayout.jsx
│   └── AuthLayout.jsx
├── pages/
│   ├── auth/
│   ├── dashboard/
│   ├── companies/
│   ├── contacts/
│   ├── leads/
│   ├── campaigns/
│   ├── tasks/
│   ├── notifications/
│   ├── users/
│   └── settings/
├── features/
├── services/
│   ├── api.js
│   └── *.api.js
├── context/
├── hooks/
├── routes/
├── utils/
├── styles/
├── App.jsx
└── main.jsx
```

### 4.3 Page inventory

| Route | Page | Access |
|---|---|---|
| `/login` | Login | Public |
| `/dashboard` | Role-specific dashboard | Authenticated |
| `/companies` | Company list | Admin, Sales, permitted Marketing |
| `/companies/:id` | Company detail and activity timeline | Authorized account scope |
| `/contacts` | Contact list | Authorized roles |
| `/leads` | Lead list and pipeline | Admin, Sales |
| `/campaigns` | Campaign list | Admin, Marketing |
| `/campaigns/:id` | Campaign detail | Admin, Marketing |
| `/tasks` | Task list | Authorized task scope |
| `/notifications` | Notifications | Authenticated |
| `/users` | User administration | Admin |
| `/settings` | Profile and preferences | Authenticated |

## 5. Data model details

Field-level schema definitions and indexes are specified in [ER-Diagram.md](./ER-Diagram.md). General conventions:

- Store references as ObjectIds.
- Use UTC timestamps in storage and format for the user's timezone in the UI.
- Validate enums and required fields.
- Normalize email values before uniqueness checks.
- Exclude password hashes and private fields from serialization.
- Use explicit projections for analytics and list endpoints.
- Keep activity/event records append-oriented; avoid rewriting historical events.

## 6. Intent scoring algorithm

### Input

Validated activity event with `eventId`, `companyId`, `visitorId`, `sessionId`, `eventType`, `page`, and `occurredAt`.

### Rule map

| Event type | Points |
|---|---:|
| `homepage_view` | 5 |
| `product_view` | 10 |
| `pricing_view` | 20 |
| `brochure_download` | 15 |
| `contact_enquiry` | 30 |
| `repeat_visit` | 10 |

### Processing steps

1. Validate payload and allowed event type.
2. Check that the event ID has not already been accepted.
3. Persist the event with a unique index on `eventId`.
4. Calculate points using the server-side rule map.
5. Update the associated company score safely, capped at 100.
6. Derive level: Low 0–39, Medium 40–69, High 70–100.
7. Record the score update metadata for explainability.

Use an atomic update or a transaction where supported. A duplicate-key error means the event was already processed and must not award points again. If score recomputation is used, aggregate accepted activities rather than trusting client-submitted scores.

Pseudocode:

```js
async function processActivity(input) {
  const event = validateAndNormalize(input);
  const points = SCORE_RULES[event.eventType];

  try {
    await Activity.create(event);
  } catch (error) {
    if (error.code === 11000) return { duplicate: true };
    throw error;
  }

  const company = await Company.findByIdAndUpdate(
    event.companyId,
    [
      { $set: { intentScore: { $min: [100, { $add: ["$intentScore", points] }] } } },
      { $set: {
        intentLevel: {
          $switch: {
            branches: [
              { case: { $lt: ["$intentScore", 40] }, then: "Low" },
              { case: { $lt: ["$intentScore", 70] }, then: "Medium" }
            ],
            default: "High"
          }
        }
      } }
    ],
    { new: true }
  );

  return { company };
}
```

Implementation note: ensure the update pipeline uses the post-increment score for level classification; alternatively compute the final score explicitly in a transaction. The example illustrates the processing boundary, not a drop-in implementation.

## 7. Lead lifecycle

Allowed states:

- New
- Contacted
- Qualified
- Proposal
- Negotiation
- Converted
- Lost

The service validates transitions and records `fromStatus`, `toStatus`, `changedBy`, and `changedAt`. A manager/Admin can assign or reassign a lead. A representative can update only an assigned lead within their scope.

## 8. Notification processing

1. Domain service emits an internal notification request after a successful business action.
2. Notification service inserts the notification document.
3. Socket server emits to the authenticated user's server-derived room.
4. Client updates its unread count and notification feed.
5. The database remains the source of truth.

Never allow the browser to choose another user's socket room. Handle offline users through persisted records.

## 9. Analytics implementation

Use MongoDB aggregation pipelines with match conditions derived from the authenticated user's scope. Apply date filters before grouping where possible. Avoid loading full collections into application memory.

Suggested dashboard metrics:

- `companyCount`
- `contactCount`
- `leadCount`
- `highIntentCompanyCount`
- `activeCampaignCount`
- `convertedLeadCount`
- `conversionRate`
- `pipelineValue`

Define conversion rate consistently, e.g. converted leads divided by all closed leads (Converted + Lost) for the selected period. Label the definition in the API documentation and UI.

## 10. Error and response conventions

Success:

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

Failure:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request is invalid.",
    "details": []
  }
}
```

Use appropriate HTTP status codes: 200, 201, 204, 400, 401, 403, 404, 409, 422, and 500. Never expose stack traces or secrets to clients.

## 11. Testing strategy

- Unit tests: intent rules, lead transitions, permission predicates, validators.
- Integration tests: authentication, CRUD, pagination, ownership, activity deduplication.
- Socket tests: authenticated connection, private-room isolation, offline persistence.
- Frontend tests: protected navigation, forms, loading/error/empty states, role-aware navigation.
- End-to-end tests: create company → add contact → track demo activity → qualify lead → complete task → inspect analytics.

## 12. Configuration

Provide `.env.example` with placeholders only, such as:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=
APP_ORIGIN=http://localhost:5173
DEMO_SITE_ORIGIN=http://localhost:4173
SESSION_SECRET=
ACCESS_TOKEN_SECRET=
```

Do not commit real credentials. Production configuration must use the hosting provider's secret manager.
