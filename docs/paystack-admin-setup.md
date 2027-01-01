# Paystack credentials and webhook setup

Open Admin → Configuration → Payments & commission → Paystack connection.
Choose test mode first. Enter the Paystack secret API key and the matching
webhook signing secret. Save, then choose **Verify API connection**. Blank fields
preserve saved keys in the same mode; changing mode requires new credentials.
The remove-credentials checkbox clears both. Keys are encrypted using Agentibe's
existing vault/envelope in SQLite and PostgreSQL and never returned by snapshots.
Changes require the existing owner/recent-MFA permission in the shared runtime.

The connection check performs only `GET https://api.paystack.co/balance`, never a
charge, payout or transaction initialization. It records a sanitized success or
failure; balances, account details and provider error bodies are not stored in
admin status. No credentials were added to source, environment templates or logs.

Copy the displayed webhook URL into the corresponding mode in Paystack:

```text
https://agentibe.com/api/billing/paystack/webhook
```

The actual displayed origin follows the configured public origin. The route
accepts bounded raw JSON, verifies timestamped `Paystack-Signature` with the saved
`whsec_` secret, rejects stale/tampered or mode-conflicting events, and stores only
last receipt metadata/digest. Duplicate latest receipts do not change state.
Deprecated `X-Paystack-Signature` verification with the secret API key is supported
only when no signing secret is configured. After configuring a signing secret,
the timestamped signature is required. Rotate secrets in Paystack and save the new
value here; the latest saved signing key is used. Do not remove the legacy API key
before Paystack is sending the modern header.

Use **Refresh webhook status** after a signed Paystack test delivery. API-key
verification does not prove webhook reachability. The application must be
deployed at a public HTTPS origin and any reverse proxy must preserve the request
body and signature headers.

## Scope

This implements credential management, read-only connection verification and
signed webhook *receipt*. It does **not** implement or activate a Paystack
commission-collection adapter, buyer checkout, subaccounts, split settlement,
refund/dispute accounting or escrow. Payment events are acknowledged as
`configuration_receipt_only`, with `paymentsApplied: false`, and cannot mark orders
or commission paid. The existing Stripe provider/collection configuration is
unchanged. Saving live credentials does not authorize live charges. Full Paystack
money movement needs a separate tested adapter, transaction verification, event
journal/reconciliation, supplier authorization and country/currency eligibility.
Do not route real payments through this setup-only endpoint expecting ledger updates.

Verification commands:

```powershell
node --test backend/test/paystack-settings.test.mjs backend/test/admin-configuration.test.mjs
npm --prefix mobile run test:admin:paystack
```

Shared PostgreSQL coverage is in `shared-configuration.test.mjs` and includes an
actual HTTP signed-receipt request through the shared service boundary. UI tests
use synthetic credentials and mocked configuration responses; no Paystack account
was contacted. Provider account activation, actual API access and real webhook
delivery remain operator acceptance steps after deployment.

Official references:
- https://paystack.com/docs/v2/developer-tools/integration/api-keys
- https://paystack.com/docs/v2/developer-tools/integration/webhooks
