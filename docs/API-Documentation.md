# MarketPulse — REST API Documentation

**API version:** v1  
**Base path:** `/api/v1`  
**Transport:** HTTPS + JSON  
**Related:** [Requirements](./REQUIREMENTS.md) · [HLD](./HLD.md) · [LLD](./LLD.md)

## 1. Conventions

### Base URL

Development example: `http://localhost:5000/api/v1`

Production URL is supplied by deployment configuration.

### Authentication

Protected routes require the configured authenticated session/token. If cookie authentication is used, the browser sends the HttpOnly cookie and state-changing requests must include the configured CSRF protection. Never place secrets in frontend source code.

### Headers

```http
Content-Type: application/json
Accept: application/json
```

### Standard success response

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

### Standard error response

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

### Status codes

| Code | Meaning |
|---:|---|
| 200 | Successful read/update |
| 201 | Resource created |
| 204 | Successful request with no response body |
| 400 | Invalid request syntax or parameters |
| 401 | Missing or invalid authentication |
| 403 | Authenticated but not permitted |
| 404 | Resource not found or not visible in caller's scope |
| 409 | Duplicate or conflicting operation |
| 422 | Valid JSON but invalid domain data |
| 429 | Rate limit exceeded |
| 500 | Unexpected server error |

### Pagination

List endpoints use:

- `page`: 1-based page number, default 1.
- `limit`: default 20, maximum 100.
- `sortBy`: allowlisted field.
- `order`: `asc` or `desc`.

Example: `GET /companies?page=1&limit=20&sortBy=name&order=asc`

Paginated response metadata:

```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

## 2. Authentication endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/auth/login` | Public, rate-limited | Authenticate user |
| POST | `/auth/logout` | Authenticated | End session |
| GET | `/auth/me` | Authenticated | Current user profile |
| POST | `/auth/register` | Admin or invitation flow | Create user; never permit public Admin self-assignment |

### POST /auth/login

Request:

```json
{
  "email": "sales@example.test",
  "password": "example-password"
}
```

Success data contains a safe user profile and the configured session result. Never return passwordHash.

## 3. User endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/users` | Admin |
| POST | `/users` | Admin |
| GET | `/users/:id` | Admin or permitted self |
| PATCH | `/users/:id` | Admin or permitted self-profile fields |
| PATCH | `/users/:id/status` | Admin |

User list supports `role`, `teamId`, `isActive`, and pagination filters. Only Admin can change roles and account status.

## 4. Company endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/companies` | Admin, Sales scope, permitted Marketing scope |
| POST | `/companies` | Admin, Sales Manager; configured Sales Rep scope |
| GET | `/companies/:id` | Authorized account scope |
| PATCH | `/companies/:id` | Authorized account scope |
| DELETE | `/companies/:id` | Admin; preferably archive instead of hard delete |
| GET | `/companies/:id/activities` | Authorized account scope |
| GET | `/companies/:id/contacts` | Authorized account scope |
| GET | `/companies/:id/leads` | Authorized sales scope |

Supported list filters: `search`, `industry`, `status`, `intentLevel`, `ownerId`, `country`, `companySize`, pagination, and allowlisted sorting.

Create example:

```json
{
  "name": "Sample Jewellery Works",
  "website": "https://example.test",
  "industry": "Jewellery Manufacturing",
  "location": {
    "city": "Ahmedabad",
    "state": "Gujarat",
    "country": "India"
  },
  "companySize": "51-200",
  "status": "Prospect"
}
```

The backend sets ownership and initial intent score according to the authenticated user's permissions; clients cannot set arbitrary intent scores.

## 5. Contact endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/contacts` | Authenticated, role/owner scope |
| POST | `/contacts` | Admin, Sales Manager, Sales Representative within company scope |
| GET | `/contacts/:id` | Authenticated, role/owner scope |
| PATCH | `/contacts/:id` | Admin, Sales Manager, Sales Representative within company scope |
| DELETE | `/contacts/:id` | Admin, Sales Manager, Sales Representative within company scope |
| POST | `/contacts/:id/tracking-token` | Admin, Sales Manager, Sales Representative within company scope |
| DELETE | `/contacts/:id/tracking-token` | Admin, Sales Manager, Sales Representative within company scope |

Filters: `companyId`, `q`, and pagination.

### Contact tracking-link lifecycle

Generate a per-contact bearer token:

```http
POST /contacts/:contactId/tracking-token
Authorization: Bearer <access-token>
```

The response returns the raw random token once. The database stores only its SHA-256 hash. Build a tracked website URL by adding the token as the `mp_token` query parameter, for example `https://customer.example/?mp_token=<raw-token>`. Do not put the token in logs, analytics, or public documentation.

Revoke the current token:

```http
DELETE /contacts/:contactId/tracking-token
Authorization: Bearer <access-token>
```

Revocation invalidates links immediately. Generate a new token to issue a replacement link.

Create example:

```json
{
  "firstName": "Riya",
  "lastName": "Shah",
  "email": "riya@example.test",
  "designation": "Operations Manager",
  "companyId": "000000000000000000000001"
}
```

The example ObjectId is illustrative only.

## 6. Lead endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/leads` | Admin and authorized Sales scope |
| POST | `/leads` | Admin, Sales Manager |
| GET | `/leads/:id` | Assigned/authorized scope |
| PATCH | `/leads/:id` | Assigned/authorized scope |
| PATCH | `/leads/:id/assign` | Admin, Sales Manager |
| PATCH | `/leads/:id/status` | Assigned rep, manager, Admin |

Allowed statuses: `New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `Converted`, `Lost`.

Create example:

```json
{
  "title": "Jewellery ERP evaluation",
  "companyId": "000000000000000000000001",
  "contactId": "000000000000000000000002",
  "estimatedValue": 250000,
  "status": "New"
}
```

The API validates that the contact belongs to the selected company. The currency for estimatedValue must be defined in deployment/business configuration before production reporting.

## 7. Activity tracking endpoints

| Method | Endpoint | Access |
|---|---|---|
| POST | `/tracking/events` | Public, consent-required, rate-limited and token-validated |
| GET | `/tracking/companies/:companyId` | Authenticated, authorized account scope |

Tracked event request:

```json
{
  "consent": true,
  "trackingToken": "<raw-contact-token>",
  "visitorId": "123e4567-e89b-42d3-a456-426614174000",
  "sessionId": "123e4567-e89b-42d3-a456-426614174001",
  "eventType": "pricing",
  "pagePath": "/pricing",
  "siteDomain": "customer.example"
}
```

Allowed event types: `homepage`, `product`, `pricing`, `brochure`, and `contact`. The browser must send an `X-Idempotency-Key` header.

The server hashes the token, resolves the contact and company from the stored token, and requires the request Origin to match the company's registered website domain. Tracking is rejected until that domain is configured. Add the exact demo-site origin (including scheme and optional `www` host) to the backend `CORS_ORIGINS` allowlist. The browser cannot supply a company ID or intent score. Events without a contact token return an anonymous response and are not persisted or included in prospect intent scoring. Events require explicit visitor consent.

## 8. Campaign endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/campaigns` | Admin, Marketing |
| POST | `/campaigns` | Admin, Marketing |
| GET | `/campaigns/:id` | Admin, Marketing |
| PATCH | `/campaigns/:id` | Admin, Marketing |
| PATCH | `/campaigns/:id/status` | Admin, Marketing |
| GET | `/campaigns/:id/accounts` | Admin, Marketing |
| POST | `/campaigns/:id/accounts` | Admin, Marketing |
| DELETE | `/campaigns/:id/accounts/:companyId` | Admin, Marketing |

Campaign status values: Draft, Active, Paused, Completed.

Campaign create example:

```json
{
  "name": "Jewellery ERP Q1 Outreach",
  "description": "Reach jewellery businesses evaluating ERP tools.",
  "audienceCriteria": {
    "industry": ["Jewellery Manufacturing", "Jewellery Wholesale"],
    "intentLevel": ["Medium", "High"],
    "country": ["India"]
  },
  "startDate": "2027-01-01T00:00:00.000Z",
  "endDate": "2027-03-31T23:59:59.000Z",
  "status": "Draft"
}
```

The server validates audience criteria against an allowlist; arbitrary MongoDB query operators must not be accepted from clients.

## 9. Task endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/tasks` | Own/team/admin scope |
| POST | `/tasks` | Authorized user |
| GET | `/tasks/:id` | Own/team/admin scope |
| PATCH | `/tasks/:id` | Own/team/admin scope |
| DELETE | `/tasks/:id` | Creator/manager/Admin policy |

Task fields include title, description, assignedTo, companyId, leadId, dueDate, priority, and status. Validate that assignee and related records are within the caller's permitted scope.

## 10. Notification endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/notifications` | Current user only |
| PATCH | `/notifications/:id/read` | Notification owner only |
| PATCH | `/notifications/read-all` | Current user only |

A user must not be able to read or update another user's notification by changing an ID.

## 11. Analytics endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/analytics/dashboard` | Role-aware |
| GET | `/analytics/sales` | Admin, Sales Manager, permitted Sales Rep |
| GET | `/analytics/marketing` | Admin, Marketing Manager |

Common query parameters: `from`, `to`, `groupBy`, and supported team/owner filters. The server applies access scope regardless of supplied filters.

Dashboard response example:

```json
{
  "success": true,
  "data": {
    "companyCount": 0,
    "contactCount": 0,
    "leadCount": 0,
    "highIntentCompanyCount": 0,
    "activeCampaignCount": 0,
    "convertedLeadCount": 0,
    "conversionRate": 0,
    "pipelineValue": 0
  },
  "meta": {
    "currency": "INR",
    "conversionRateDefinition": "converted / (converted + lost)"
  }
}
```

Values above are example shape only. Actual values must come from database aggregations.

## 12. Socket.IO events

Connection requires the same authenticated identity mechanism as the REST API.

| Direction | Event | Payload |
|---|---|---|
| Server → client | `notification:new` | Notification safe fields |
| Client → server | `notification:ack` (optional) | Notification ID owned by current user |

The server determines the private room from the verified user identity. Do not accept a room/user ID from the client as authorization. Notifications are persisted before emission.

## 13. Security requirements for API implementation

- Validate all body, path, and query parameters.
- Enforce role, team, and ownership checks in backend middleware/services.
- Rate-limit login and public tracking endpoints.
- Apply request body size limits.
- Restrict CORS to configured origins.
- Use secure cookies and CSRF defenses if cookie auth is selected.
- Avoid returning internal stack traces, secrets, password hashes, or private visitor metadata.
- Use allowlisted sorting and filtering fields.
- Never interpolate user-supplied objects directly into MongoDB query operators.
- Log administrative and sensitive state changes without logging passwords or tokens.

## 14. API implementation checklist

- [ ] Implement shared response and error format.
- [ ] Implement authentication and current-user endpoint.
- [ ] Add RBAC and record-level authorization tests.
- [ ] Implement company/contact/lead/task CRUD.
- [ ] Implement activity validation and idempotency.
- [ ] Implement server-side intent scoring.
- [ ] Implement campaign audience validation.
- [ ] Implement permission-aware analytics.
- [ ] Persist notifications and secure socket delivery.
- [ ] Publish a Postman collection and environment template.
