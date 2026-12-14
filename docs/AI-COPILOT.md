# MarketPulse AI Copilot

The AI Copilot is a read-only, authenticated business analyst exposed at `POST /api/v1/ai/ask`.

## Provider

The production default is the official Groq OpenAI-compatible Chat Completions endpoint:

`https://api.groq.com/openai/v1/chat/completions`

The backend uses Node's built-in `fetch`; no provider SDK or additional runtime dependency is required. The default model is `openai/gpt-oss-120b`. You can override the endpoint and model to use another OpenAI-compatible provider.

## Configuration

Set the following only in the backend runtime's secret/environment settings:

- `AI_API_KEY`: Groq API key (required for the recommended production setup).
- `AI_BASE_URL`: defaults to `https://api.groq.com/openai/v1`.
- `AI_MODEL`: defaults to `openai/gpt-oss-120b`.
- `AI_GATEWAY_API_KEY`: optional legacy fallback; used only when `AI_API_KEY` is absent.

Never expose the key in frontend environment variables, browser code, logs, source control, or a public demo site. On Vercel-hosted backend runtimes, follow the current Gateway OIDC guidance if using project OIDC instead of a static key; the current backend deployment target is a persistent container host, so configure a Gateway API key there.

## Request

```http
POST /api/v1/ai/ask
Authorization: Bearer <access-token>
Content-Type: application/json

{
  "question": "Which accounts should my team prioritize?",
  "periodDays": 30
}
```

`periodDays` accepts 7, 30 or 90. Requests are limited to 20 per authenticated user per 15 minutes.

## Data and access boundaries

- Admin: all account, lead and task aggregates.
- Sales Manager: their own and active direct reports' account, lead and task data.
- Sales Representative: their own account, lead and task data.
- Marketing Manager: account and intent data plus their own task data; lead records are excluded.

The role-specific context is assembled from MongoDB on the server for every request. This is role/team scoping within the current deployment; it is not proof of organization-level multi-tenant isolation. It contains aggregates and a small list of high-intent account names; it does not send contact details, email addresses, credentials, notes or session tokens to the model. The model cannot call tools or mutate CRM records. The prompt instructs it to use only supplied data and to disclose when a metric is unavailable.

## Error responses

- `AI_NOT_CONFIGURED` (503): add `AI_API_KEY` to the backend runtime.
- `INVALID_AI_REQUEST` (400): invalid question or reporting period.
- `AI_RATE_LIMIT` (429): too many requests for this user.
- `AI_PROVIDER_ERROR` (502): Gateway/provider request failed.
- `AI_TIMEOUT` (504): model did not respond within 25 seconds.

The UI stores conversation messages only in client memory; no conversation history is persisted.
