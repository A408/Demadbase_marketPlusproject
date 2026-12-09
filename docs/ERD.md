# MarketPulse Entity Relationship Overview

```mermaid
erDiagram
  USERS ||--o{ COMPANIES : owns
  USERS ||--o{ LEADS : assigned
  USERS ||--o{ TASKS : assigned
  USERS ||--o{ NOTIFICATIONS : receives
  COMPANIES ||--o{ CONTACTS : has
  COMPANIES ||--o{ LEADS : generates
  COMPANIES ||--o{ ACTIVITIES : records
  CONTACTS ||--o{ LEADS : qualifies
  CONTACTS ||--o{ ACTIVITIES : performs
  CAMPAIGNS ||--o{ CAMPAIGN_ACCOUNTS : targets
  COMPANIES ||--o{ CAMPAIGN_ACCOUNTS : included
  COMPANIES ||--o{ TASKS : relates
  LEADS ||--o{ TASKS : follows_up
```

## Entities
- User: name, email, passwordHash, role, active, managerId.
- Company: name, domain, industry, employeeRange, location, ownerId, intentScore, intentBand, lifecycle.
- Contact: companyId, identity/contact fields, consent, source.
- Lead: companyId, contactId, ownerId, status, source, value, notes, history.
- Activity: companyId/contactId optional, visitorId/sessionId, eventType, pagePath, occurredAt, idempotencyKey.
- Campaign: name, channel, status, date range, budget, audienceRules, createdBy.
- CampaignAccount: campaignId, companyId, status, attribution and result.
- Task: title, ownerId, assignedBy, optional companyId/leadId, dueAt, status.
- Notification: userId, type, title, body, resource reference, readAt.

Use references and indexes; enforce unique normalized user email and activity idempotency key. Sensitive data collection must be minimized.
