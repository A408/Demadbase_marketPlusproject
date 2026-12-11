# MarketPulse Access & AI Copilot Runbook

## Public entry points

- Public landing page: `/`
- Team sign-in: `/login`
- Team access request: `/register`
- Administrator sign-in: `/admin`

Administrator and team sign-in use the same authentication service but are separated by role checks. A user with the wrong role is rejected from the selected portal and the newly created session is revoked.

## Account creation

### Administrator-created accounts

1. Sign in at `/admin`.
2. Open **Users**.
3. Select **Add user**.
4. Enter the user's name, work email, temporary password, and role.
5. Assign a reporting manager when creating a Sales Representative, if applicable.
6. Share the temporary password through a secure channel.

Only an authenticated administrator can use the `POST /api/v1/auth/register` endpoint. Public registration cannot create an administrator account.

### Team access requests

1. Open `/register` from the public landing page or team sign-in page.
2. Submit name, email, and a password of at least 12 characters.
3. The request creates an inactive Sales Representative account.
4. An administrator reviews the request under **Users** and activates the account.
5. The user can sign in after activation.

Access requests are rate-limited and return a generic response to avoid disclosing whether an email address already exists.

## Password changes

Both administrator and team members can change their own password from **Settings** inside their workspace.

- The current password is required.
- The new password must contain at least 12 characters and differ from the current password.
- All active sessions are revoked after a successful password change.
- The user must sign in again with the new password.

## Vercel AI Gateway configuration

Configure AI settings on the **Railway backend service only**. Never put an AI key in the React/Vercel frontend or source control.

Recommended Railway variables:

```env
AI_GATEWAY_API_KEY=<your Vercel AI Gateway key>
AI_BASE_URL=https://ai-gateway.vercel.sh/v1
AI_MODEL=openai/gpt-5.4-mini
```

The backend also supports the generic `AI_API_KEY` variable for OpenAI-compatible providers. If using that variable with Vercel AI Gateway, set `AI_BASE_URL` to `https://ai-gateway.vercel.sh/v1`. Gateway model IDs should use the `provider/model` form.

After saving backend variables, redeploy the backend service. Do not deploy unrelated staged MongoDB changes as part of an AI-only release.

### Copilot verification

1. Sign in to either portal.
2. Open **AI Copilot**.
3. Check that the configuration state is detected.
4. Ask a simple question about the reporting context.
5. Confirm a response is returned and the context counts match the user's permitted data scope.

The status endpoint `GET /api/v1/ai/status` confirms that configuration variables are present; it does not prove that the key is valid. A successful `POST /api/v1/ai/ask` response verifies provider connectivity. Provider errors are sanitized and the assistant remains read-only.

## Automated verification

Run from the repository root:

```bash
npm ci
npm test
npm run test:e2e
npm run build
```

The end-to-end suite uses an isolated `marketpulse_e2e` MongoDB database and seeded test-only administrator and worker accounts. Never point the E2E bootstrap at production data.

## Release checklist

- [ ] Backend unit tests pass.
- [ ] Frontend component tests pass.
- [ ] Browser E2E tests pass for administrator and worker roles.
- [ ] Frontend production build passes.
- [ ] Backend container build passes.
- [ ] AI Gateway key and model are configured on Railway backend.
- [ ] AI Copilot returns a real answer in the deployed environment.
- [ ] No unrelated Railway staged changes are deployed.
- [ ] Temporary credentials are rotated before external handover.


## Password recovery (new)

- Team and administrator sign-in pages link to `/forgot-password`.
- The API returns the same generic response whether or not an active email exists.
- When configured, the backend sends a one-time reset link through Resend. Tokens are stored as SHA-256 hashes, expire after 15 minutes, and are deleted after use.
- Successful recovery changes the password, revokes all active sessions, and invalidates any other outstanding reset links.
- Recovery endpoints are rate-limited. Never send password reset tokens through chat or support tickets.

### Required Railway email variables

Set these on the **backend service** (not the Vercel frontend):

- `RESEND_API_KEY`: a Resend API key with permission to send email.
- `EMAIL_FROM`: a sender address on a domain verified in Resend, for example `MarketPulse <security@your-domain.com>`.
- `APP_URL=https://marketpulse-client.vercel.app`.

If email delivery is not configured, the forgot-password page still gives a privacy-preserving generic response, but no reset email can be delivered. Verify the sender domain and test delivery before announcing password recovery as available in production.
