# MarketPulse — Database Design and ER Diagram

**Database:** MongoDB  
**ODM:** Mongoose  
**Related:** [HLD](./HLD.md) · [LLD](./LLD.md) · [Requirements](./REQUIREMENTS.md)

## 1. Data design principles

- Use one collection per primary domain entity.
- Use ObjectId references for ownership and relationships.
- Keep visitor activity append-oriented for reliable audit and scoring.
- Store derived company intent score for fast list/dashboard reads, while retaining source activities for explanation and recomputation.
- Store UTC timestamps.
- Add indexes for frequent filters and unique business constraints.
- Validate references and access scope in services; Mongoose references do not enforce foreign keys automatically.

## 2. Entity relationship diagram

```mermaid
erDiagram
    USERS ||--o{ COMPANIES : owns
    USERS ||--o{ LEADS : assigned_to
    USERS ||--o{ TASKS : assigned_to
    USERS ||--o{ CAMPAIGNS : creates
    USERS ||--o{ NOTIFICATIONS : receives
    COMPANIES ||--o{ CONTACTS : contains
    COMPANIES ||--o{ LEADS : generates
    CONTACTS o|--o{ LEADS : associated_with
    COMPANIES ||--o{ ACTIVITIES : has
    CAMPAIGNS ||--o{ CAMPAIGN_ACCOUNTS : targets
    COMPANIES ||--o{ CAMPAIGN_ACCOUNTS : included_in
    COMPANIES o|--o{ TASKS : related_to
    LEADS o|--o{ TASKS : followed_up_by

    USERS {
      ObjectId _id PK
      string name
      string email UK
      string passwordHash
      string role
      ObjectId managerId FK
      boolean isActive
      date createdAt
      date updatedAt
    }
    COMPANIES {
      ObjectId _id PK
      string name
      string website
      string industry
      string city
      string country
      string companySize
      string status
      number intentScore
      string intentLevel
      ObjectId ownerId FK
      date createdAt
      date updatedAt
    }
    CONTACTS {
      ObjectId _id PK
      string firstName
      string lastName
      string email
      string phone
      string designation
      ObjectId companyId FK
      date createdAt
      date updatedAt
    }
    LEADS {
      ObjectId _id PK
      string title
      ObjectId companyId FK
      ObjectId contactId FK
      ObjectId assignedTo FK
      string status
      number estimatedValue
      array statusHistory
      date createdAt
      date updatedAt
    }
    ACTIVITIES {
      ObjectId _id PK
      string eventId UK
      ObjectId companyId FK
      string visitorId
      string sessionId
      string eventType
      string page
      number pointsAwarded
      date occurredAt
    }
    CAMPAIGNS {
      ObjectId _id PK
      string name
      string description
      object audienceCriteria
      string status
      date startDate
      date endDate
      ObjectId createdBy FK
    }
    CAMPAIGN_ACCOUNTS {
      ObjectId _id PK
      ObjectId campaignId FK
      ObjectId companyId FK
      string status
      number enquiries
      number convertedLeads
      date addedAt
    }
    TASKS {
      ObjectId _id PK
      string title
      ObjectId assignedTo FK
      ObjectId companyId FK
      ObjectId leadId FK
      date dueDate
      string priority
      string status
    }
    NOTIFICATIONS {
      ObjectId _id PK
      ObjectId userId FK
      string title
      string message
      string type
      ObjectId relatedEntityId
      boolean isRead
      date createdAt
    }
```

## 3. Collection specifications

### 3.1 Users

| Field | Type | Rules |
|---|---|---|
| `_id` | ObjectId | Primary identifier |
| `name` | String | Required, trimmed |
| `email` | String | Required, normalized, unique |
| `passwordHash` | String | Required, never serialized |
| `role` | String | Admin, SalesManager, SalesRep, MarketingManager |
| `managerId` | ObjectId | Optional reference to manager |
| `teamId` | ObjectId/String | Optional team identifier |
| `isActive` | Boolean | Default true |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps |

Indexes: unique normalized email; role/team for administrative filters.

### 3.2 Companies

| Field | Type | Rules |
|---|---|---|
| `name` | String | Required |
| `website` | String | Optional, normalized URL |
| `industry` | String | Optional |
| `location` | Object | city, state, country |
| `employeeCount` | Number | Optional, non-negative |
| `annualRevenue` | Number | Optional; define currency before production |
| `companySize` | String | Configured size band |
| `status` | String | Prospect, Active, Customer, Archived |
| `intentScore` | Number | Integer 0–100, default 0 |
| `intentLevel` | String | Low, Medium, High |
| `ownerId` | ObjectId | Reference to User |
| `createdAt`, `updatedAt` | Date | Timestamps |

Indexes: text/search strategy for name; ownerId; industry; intentLevel; status.

### 3.3 Contacts

| Field | Type | Rules |
|---|---|---|
| `firstName`, `lastName` | String | Required names |
| `email` | String | Optional, normalized |
| `phone` | String | Optional, normalized |
| `designation` | String | Optional |
| `companyId` | ObjectId | Required Company reference |
| `createdAt`, `updatedAt` | Date | Timestamps |

Indexes: companyId; email where present.

### 3.4 Leads

| Field | Type | Rules |
|---|---|---|
| `title` | String | Required |
| `companyId` | ObjectId | Required Company reference |
| `contactId` | ObjectId | Optional Contact reference |
| `assignedTo` | ObjectId | Optional User reference |
| `status` | String | New, Contacted, Qualified, Proposal, Negotiation, Converted, Lost |
| `estimatedValue` | Number | Non-negative; currency policy required |
| `notes` | String | Optional |
| `statusHistory` | Array | fromStatus, toStatus, changedBy, changedAt |
| timestamps | Date | createdAt, updatedAt |

Indexes: companyId; assignedTo + status; status; createdAt.

### 3.5 Activities

| Field | Type | Rules |
|---|---|---|
| `eventId` | String | Required, globally unique idempotency key |
| `companyId` | ObjectId | Required Company reference |
| `visitorId` | String | Pseudonymous identifier |
| `sessionId` | String | Session identifier |
| `eventType` | String | Allowlisted event enum |
| `page` | String | Validated relative path |
| `metadata` | Mixed/Object | Strict size and field allowlist |
| `pointsAwarded` | Number | Server-calculated |
| `occurredAt` | Date | Valid timestamp |
| `createdAt` | Date | Server receipt time |

Indexes: unique eventId; companyId + occurredAt; sessionId + occurredAt. Consider a documented retention/TTL policy only after business and privacy requirements are confirmed.

### 3.6 Campaigns

| Field | Type | Rules |
|---|---|---|
| `name` | String | Required |
| `description` | String | Optional |
| `audienceCriteria` | Object | Validated filter definition |
| `status` | String | Draft, Active, Paused, Completed |
| `startDate`, `endDate` | Date | Valid range |
| `createdBy` | ObjectId | User reference |
| timestamps | Date | createdAt, updatedAt |

Indexes: status; createdBy; startDate/endDate.

### 3.7 CampaignAccounts

| Field | Type | Rules |
|---|---|---|
| `campaignId` | ObjectId | Required Campaign reference |
| `companyId` | ObjectId | Required Company reference |
| `status` | String | Targeted, Engaged, Responded, Converted, Excluded |
| `enquiries` | Number | Non-negative |
| `convertedLeads` | Number | Non-negative |
| `addedAt` | Date | Default now |

Indexes: unique compound campaignId + companyId; companyId.

### 3.8 Tasks

| Field | Type | Rules |
|---|---|---|
| `title` | String | Required |
| `description` | String | Optional |
| `assignedTo` | ObjectId | Required User reference |
| `companyId` | ObjectId | Optional Company reference |
| `leadId` | ObjectId | Optional Lead reference |
| `dueDate` | Date | Optional |
| `priority` | String | Low, Medium, High |
| `status` | String | Todo, InProgress, Completed, Cancelled |
| timestamps | Date | createdAt, updatedAt |

Indexes: assignedTo + status; dueDate + status; companyId; leadId.

### 3.9 Notifications

| Field | Type | Rules |
|---|---|---|
| `userId` | ObjectId | Required recipient User |
| `title` | String | Required |
| `message` | String | Required, bounded |
| `type` | String | Allowlisted notification type |
| `relatedEntityType` | String | Optional |
| `relatedEntityId` | ObjectId | Optional |
| `isRead` | Boolean | Default false |
| `createdAt` | Date | Timestamp |

Indexes: userId + createdAt descending; userId + isRead.

## 4. Relationship and deletion policy

- Company deletion should normally be archival, not hard deletion, because activities, leads, and campaign reporting depend on it.
- User deactivation should preserve historical ownership and audit references.
- Contact deletion should be restricted or soft-deleted if referenced by a lead.
- Campaign-account links should be unique per campaign/company pair.
- Deletion of historical activity records must follow the agreed retention policy.
- For optional references, validate that referenced documents exist and are within the caller's access scope.

## 5. Seed data for development

Create fictional, clearly labelled sample records for:

- Jewellery manufacturers
- Jewellery wholesalers
- Jewellery retailers
- Contacts with fictional names and example.test email domains
- Leads across all lifecycle stages
- Demo website activity events
- Campaigns and tasks

Never use real customer personal data in development seed files.

## 6. Data integrity checklist

- [ ] Unique normalized user email.
- [ ] Unique activity eventId.
- [ ] Unique campaignId + companyId.
- [ ] All score values remain between 0 and 100.
- [ ] All lead statuses and roles use enumerated values.
- [ ] References are validated before writes.
- [ ] Common query paths are indexed.
- [ ] Analytics use authorized scopes.
- [ ] Password hashes are excluded from every public response.
