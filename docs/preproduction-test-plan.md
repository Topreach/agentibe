# Agentibe preproduction test plan

Revision: 2026-11-16. Decision: not yet cleared for production. Automated tests are one layer of evidence; they do not replace real platform, deployment and operational checks.

## Execution order and release gates

| Stage | Work and evidence required | Current status |
|---|---|---|
| 1. Isolated automated baseline | Regression suite, service contract, real local HTTP integration, malformed input, no fabricated missing facts, package dependency test | Implemented; final suite: 233 passing tests |
| 2. Owned Shopify developer store | Authorised onboarding; actual Storefront access, published products, variants, stock, images, optional video and unsupported terms | Pending account/store setup |
| 3. Owned HTTPS service staging | Deploy the isolated service sandbox behind the approved HTTPS gateway; complete dashboard onboarding and real network search | Local server tested; HTTPS deployment and dashboard flow pending |
| 4. Owned WooCommerce staging | Public Store API search, product types, currency formats, protected/unpublished data handling and real image formats | Pending store setup |
| 5. Sandbox attribution | Separately approved non-read-only connection; buyer confirmation, referral persistence, signed order/refund reports, authoritative confirmation, idempotency and ledger reconciliation | Pending reporting integration; live collection stays disabled |
| 6. Identity and security | Browser role/isolation checks, direct endpoint access, revoked credentials/sessions, admin-only actions, XSS/SSRF cases, token replay, real HTTPS/cookie/proxy configuration | Automated coverage exists; deployment-specific checks pending |
| 7. Reliability and operations | Planned-load tests on staging, supplier failure recovery, backup/restore drill, alert delivery, logs without secrets, deployment/rollback drill | Pending |
| 8. External supplier usability | At least one consenting ecommerce merchant and one service business; measure real onboarding effort and verify expected data | Pending |
| 9. Release decision | Operator reviews dated evidence, unresolved defects and actual feature scope; repeat affected checks after fixes | Pending |

Use separate test account databases, credentials, endpoints and reports. Never register fictional offers as real suppliers or mix sandbox sales with real financial records. Keep all test offers visibly marked SANDBOX.

## Service sandbox now available

Files: `sandbox/services/server.mjs` and `offers.mjs`. Start command: `npm run sandbox:services` after configuring the required environment. The server binds to loopback port 4001 by default. It is not a deployment or a live supplier connection.

Five fictional offers cover fixed consultation, hourly support, starting-price website development, quotation-based mobile app development and a fixed cybersecurity review. Prices are synthetic USD test values. The quoted service has a null amount, not zero. Warranty and deadlines are deliberately unknown. Flutter is declared only for the app-development fixture. Images are illustrative existing photographs, not evidence of a real business.

The service exposes:

| Endpoint | Purpose |
|---|---|
| `GET /health` | Explicit sandbox/read-only status |
| `POST /agentibe/v2/search` | Authenticated bounded service search |
| `POST /agentibe/v2/offer-lookup` | Authenticated lookup by offer ID |
| `GET /agentibe/v2/policies` | Authenticated source-bound test policy |
| `/services/...` and `/policies` | Clearly fictional source pages |
| `GET /media/service.jpg` | Illustrative photograph for image-proxy testing |

There are no booking, checkout or paid-order actions. The fixture search is a simple relevance exercise; it does not establish sophisticated service matching. Unmapped constraints are explicitly returned as unsupported.

Required environment:

- `AGENTIBE_SANDBOX_MODE=1` — explicit opt-in.
- `AGENTIBE_SANDBOX_ORIGIN` — owned public HTTPS staging origin used in returned source/media URLs.
- `AGENTIBE_SANDBOX_CONNECTION_ID` — the actual saved test connection ID; must match Agentibe configuration.
- `AGENTIBE_SANDBOX_TOKEN` — dedicated 32–200 character token using letters/digits/underscore/hyphen. Store privately; never paste in chat or commit it.
- Optional `AGENTIBE_SANDBOX_PORT`, default 4001.

The production transport still rejects localhost, private IP addresses and HTTP. Local integration tests inject a test-only transport to exercise the real universal driver over loopback; this does **not** weaken runtime restrictions. Full dashboard testing requires an owned public HTTPS origin forwarded to this server by an appropriate gateway. No gateway or hosting account has been created.

The server rejects unauthorised calls, unsupported methods, malformed/null/array JSON, oversized bodies and invalid searches. It returns no API credential in responses. No OpenAI request is needed to start or exercise the adapter; Buyer Bot answer tests are separate.

## Local development example

Run from the project folder in PowerShell. Replace the origin and connection ID with the real staging values. The key generation below keeps the token in the current shell environment without printing it.

```powershell
$env:AGENTIBE_SANDBOX_MODE = '1'
$env:AGENTIBE_SANDBOX_ORIGIN = 'https://YOUR-OWNED-STAGING-HOST'
$env:AGENTIBE_SANDBOX_CONNECTION_ID = 'YOUR-SAVED-TEST-CONNECTION-ID'
$sandboxTokenBytes = New-Object byte[] 32
$sandboxRng = [Security.Cryptography.RandomNumberGenerator]::Create()
$sandboxRng.GetBytes($sandboxTokenBytes)
$env:AGENTIBE_SANDBOX_TOKEN = ([BitConverter]::ToString($sandboxTokenBytes)).Replace('-', '')
$sandboxRng.Dispose()
npm run sandbox:services
```

Keep the same token for the matching secure dashboard credential entry. A newly generated token invalidates the previous value; rerun the connection test after updating both sides. No normal Agentibe server or existing port has been stopped or replaced by preparing this pack.

## Detailed functional checks

Use the existing [two-supplier pilot pack](Agentibe-Two-Supplier-Pilot-Pack.md) for exact queries, source evidence and scorecard. Add these boundaries to the review:

- Compare a result with the exact supplier variant and currency; parent prices are not exact variant prices.
- Test explicit unavailable results and correct zero-match results separately from known-positive probe scenarios. The current probe review requires at least one offer per included scenario.
- Test real supplier image formats, valid-but-unsupported formats, broken images and video links. Record compatibility gaps, not just successful URLs.
- Ask multi-part questions, unknown warranty/deadline questions and questions containing instruction-like text. Review the selected evidence for relevance as well as absence of fabricated prose.
- Verify pricing basis and service scope; do not turn starting/hourly/quotation-based prices into guessed totals. Estimated taxes do not establish a complete confirmed total.
- Confirm one slow/401/429/500 supplier does not erase other suppliers' results. Run deliberate faults in the controlled harness or supplier-approved sandbox.
- Verify account isolation, token ownership/expiry, revoked access, configuration-change invalidation and no direct admin access from buyer/supplier sessions.

## Attribution and money boundaries

Read-only pilot mode blocks referral, booking and checkout handoffs. Do not disable that safeguard to make a demonstration pass. Test the commercial path only after separate sandbox authorisation and required tracking/reporting configuration.

An outbound `agentibe_ref`, browser pixel or supplier-reported paid flag is not sufficient proof of payment. Test the independent confirmation/reconciliation bridge before treating a paid report as a verified sale. Exercise duplicate reports, replayed signatures, mismatched supplier/offer/quantity/currency, partial/full refunds and the preserved historical commission-rate snapshot. A quote request must not generate sale commission.

No real charge, commission collection or payment-provider activation is authorised by this plan. Automated tests of financial rules are not proof of a working merchant checkout integration.

## Deployment and operational checks still required

Run against the intended staging deployment: trusted proxy/HTTPS and cookie behaviour, public hostname allowlists, DNS and redirect rejection, upstream limits, encrypted-secret storage and rotation, admin account controls, data backup/restore and rollback, process restart, monitoring, alert/support delivery and traffic limits. Verify the actual intended concurrent-user capacity; no million-supplier capacity claim has been established.

Recheck outstanding account/email workflows: company-email verification, recovery/MFA requirements, transactional dispatch and alert delivery. A working SMTP configuration test alone is not proof that transactional mail is sent. Decide which unfinished functions are launch blockers and which must remain unavailable and undisclosed as delivered features.

Before launch, complete a release evidence record with build identity, environment, test date, operator, observed results, defects and retest links. Do not mark pending checks passed from a unit-test count. Every marketed capability must match the verified release scope.

## This stage's evidence

Four new tests cover guarded sandbox setup, five service records/pricing semantics, real local HTTP-to-universal-adapter integration and importability of the downloadable custom connector. During package testing, missing transitive dependencies introduced by recent engine changes were found and fixed: generated connector packages now include the cost/media/transport modules they import. The generated inventory mapping still deliberately fails until a supplier implements it; no example data is substituted.

Final complete regression result: **233 passed, zero failed**. No real store was created, no real supplier was activated, no HTTPS staging deployment was performed, and no OpenAI or payment request was made during this stage. Current next dependency is the owned Shopify developer store and an owned HTTPS staging origin for the service sandbox.
