# MarketPulse Workflow Automation

The automation engine runs from the persistent API process every 15 minutes and once at startup. It currently provides:

- Follow-up task creation for New or Contacted leads with no activity for 24 hours, provided the lead has no open task.
- Audience enrollment for active campaigns using the campaign's configured industry, lifecycle and intent-band rules.
- Due-soon and overdue task notifications using the existing reminder service.
- Idempotency through a unique automation key on generated tasks and the unique campaign/account pair.

An administrator can also run the engine manually from the Automations workspace. The overview endpoint is role-scoped.

## Safety boundaries

The engine creates internal tasks, enrolls accounts in campaigns and sends in-app notifications. It does not send email or LinkedIn messages, change lead owners, mark leads as qualified, or perform customer-facing actions. External campaign delivery requires a configured delivery provider, consent/compliance checks, suppression lists, retry handling and audit logging; it must be implemented separately before enabling outbound execution.

The scheduler is process-local. Run one API scheduler instance only until a distributed lease or queue is configured. Do not scale the API horizontally with multiple schedulers enabled.
