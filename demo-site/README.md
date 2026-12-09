# Public jewellery ERP demo website

A separate public-facing sample website used to demonstrate consent-aware account activity tracking. Run from the repository root with `npm run dev:demo`.

The site sends allowlisted website activity events to the MarketPulse backend only after visitor consent. Do not transmit raw form contents, credentials, payment details or sensitive personal information. The backend validates the registered domain, origin, event schema and idempotency key before recording activity.
