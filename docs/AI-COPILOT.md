# MarketPulse AI Copilot

The AI Copilot is a read-only, authenticated business analyst exposed at `POST /api/v1/ai/ask`.

## Provider

It uses the OpenAI-compatible Chat Completions endpoint on Vercel AI Gateway:

`https://ai-gateway.vercel.sh/v1/chat/completions`

The backend uses Node's built-in `fetch`; no provider SDK or additional runtime dependency is required. Model routing is configurable with `AI_MODEL` (default: `openai/gpt-6.1-terra`).

## Configuration

Set the following only in the backend runtime's secret/environment settings:

- `AI_GATEWAY_API_KEY`: Vercel AI Gateway API key.
- `AI_MODEL`: optional `provider/model` identifier available to the Gateway.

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

The context is built from MongoDB on the server for every request. It contains aggregates and a small list of high-intent account names; it does not send contact details, email addresses, credentials, notes or session tokens to the model. The model cannot call tools or mutate CRM records. The prompt instructs it to use only supplied data and to disclose when a metric is unavailable.

## Error responses

- `AI_NOT_CONFIGURED` (503): add `AI_GATEWAY_API_KEY`.
- `INVALID_AI_REQUEST` (400): invalid question or reporting period.
- `AI_RATE_LIMIT` (429): too many requests for this user.
- `AI_PROVIDER_ERROR` (502): Gateway/provider request failed.
- `AI_TIMEOUT` (504): model did not respond within 25 seconds.

The UI stores conversation messages only in client memory; no conversation history is persisted.
