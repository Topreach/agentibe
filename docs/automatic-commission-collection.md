# Automatic supplier commission collection — common implementation

23 November 2026. User decision: keep the provider undecided and implement the common
billing workflow. No real provider adapter is registered; no real payment mandate,
card or bank account was connected; live collection remains disabled.

## What this implements

The shared authorisation, statement, collection and reconciliation engine is working
with a simulated provider. Existing accepted commission rates and historical rate
snapshots are preserved. Buyer purchase payments remain on supplier websites.

### Supplier authorisation and participation

- Suppliers separately accept commission terms, monthly billing terms and the explicit
  automatic-collection authorisation. Accepting invoice terms alone does not authorise
  a card/bank charge.
- Payment-method collection occurs on a provider-hosted HTTPS page, restricted to
  origins declared by the registered server-side adapter. Agentibe does not collect
  raw card details in its forms.
- A browser redirect cannot activate a mandate. The backend retrieves the setup from
  the provider and checks supplier identity, setup ID, mode, customer/payment-method
  references and the current consent fingerprint.
- Once platform automatic collection is enabled, commercial referral policy requires
  a valid current mandate immediately, including for new accounts. Explicit per-supplier
  requirements are also supported. Changed terms/provider, revoked authority, overdue
  balances and collection exceptions can block commercial participation.
- If a previously configured enabled provider is unavailable after restart, commercial
  policy fails closed. Read-only pilots retain their separate non-commerce purpose.
- Suppliers can revoke future automatic collection. This does not erase outstanding
  commission or undo an already-submitted payment.

### Monthly statements and financial correctness

- Only verified attributed paid-order records enter billing. Searches, registration
  and quotation drafts are never billed as sales. Reliable merchant reporting remains
  necessary; a referral click alone does not establish commission.
- Mature orders from completed UTC calendar months are grouped by supplier, currency
  and month after the accepted review period. Statements carry frozen order allocations,
  balances and authorisation fingerprints. No currency conversion or new rate is inferred.
- Collection waits until the agreed due date. The due date uses statement preparation
  time plus the accepted net-days period; late preparation does not silently backdate it.
- Exact minor-unit amounts and BigInt totals avoid floating-point percentage recalculation.
  A statement has at most 1,000 order allocations; remaining eligible orders are handled
  in a subsequent bounded pass.
- Provider requests use a stable idempotency key. An unknown submission is looked up,
  not replaced with a new charge. Provider-confirmed failure can retry the existing
  invoice, at most three total attempts, with one-day retry spacing.
- A failed outcome must identify the latest attempt key before another retry is scheduled.
  Stale failure evidence after an uncertain retry cannot authorise a replacement attempt.
- Provider results are retrieved server-side and must match statement ID, supplier,
  customer, currency, amount and mode. Exact paid amount and transaction evidence are
  required. Browser assertions cannot settle the ledger.
- Collection allocations are written atomically to the existing commission ledger.
  Duplicate confirmations cannot create duplicate receipts, and a mismatch cannot
  partially settle a statement.
- Refunds or other balance changes before submission prevent charging a stale amount.
  Changes during a submitted payment hold it for reconciliation rather than pretending
  the payment never happened or charging again. Post-collection credits/refunds remain
  explicit provider reconciliation work; automatic cash refund execution is not added.
- Unsubmitted drafts or pre-submission balance exceptions can be voided and recalculated.
  Submitted/uncertain financial outcomes cannot be discarded as if no charge occurred.
- Existing open manual invoices must be reconciled before individual migration, avoiding
  silently charging an invoice that may already be awaiting a manual bank payment.

### Scheduling and safety

The normal server resumes the collection coordinator on its existing 60-second worker
tick. It is inert while disabled. Each scan considers at most 20 statements and uses
a persistent rotating cursor, so future-dated or blocked rows cannot starve due work.
Provider calls have a 15-second deadline with advisory abort. A timeout does not prove
the provider stopped processing; uncertain outcomes are held for reconciliation.

Draft submission is claimed conditionally after rechecking authority, cancellation,
current settings and current balances. Tests cover cancellation, revocation and refunds
during provider checks and during submitted payments. A later paid confirmation cannot
silently reactivate a revoked mandate.

## Dashboard controls

**Supplier → Sales & Commission** now includes an automatic-payment section showing
provider/worker state, payment authorisation, statement history and separate consent.
With a registered provider it offers hosted setup, verification and revocation.
Without a provider it clearly explains that collection is not active; no fake payment
setup is offered.

**Admin → Commission** now includes provider status, enable/disable controls when an
adapter exists, monthly term proposals for supplier acceptance, statement preparation,
enabled-worker execution, canonical provider reconciliation and safe draft voiding.
All actions retain private authentication, ownership/same-origin checks and audit records.

## APIs

| Interface | Role |
|---|---|
| `GET /api/supplier-billing` | Authenticated supplier's public mandate/statement state; no raw payment-method references |
| `POST /api/supplier-billing` | `setup`, `verify`, `revoke`; supplier identity comes from the session |
| `GET /api/admin/collection` | Registered adapters, worker state and recent statements |
| `POST /api/admin/collection` | `terms`, `configure`, `require`, `prepare`, `run`, `reconcile`, `void` |

The recent views return at most 100 supplier statements / 200 admin statements.
This is not an unlimited financial archive or production-scale reporting system.

## Provider interface for the later integration

Adapters are trusted server-side registrations, never uploaded by a supplier or chosen
by a request that supplies arbitrary API URLs. They declare:

```text
mode: test | live
checkoutOrigins: approved HTTPS origins
createSetup({idempotencyKey, metadata: {supplierId, setupId}, usage})
retrieveSetup(providerSessionId)
checkMandate({customerId, paymentMethodId})
createInvoice({idempotencyKey, customerId, paymentMethodId,
               amountMinor, currency, metadata: {statementId, supplierId}, collection})
findInvoice(idempotencyKey)
retrieveInvoice(providerInvoiceId)
retryInvoice(providerInvoiceId, {idempotencyKey, customerId, paymentMethodId})
```

Calls also receive an options object containing AbortSignal. Adapters must enforce
their provider's supported countries, currencies, payment-method capabilities,
minimum/maximum charges, timeouts and durable idempotency behaviour.

Normalised setup evidence includes status, supplierId, setupId, mode, customerId and
paymentMethodId. Normalised invoice evidence includes id, customerId, currency,
amountMinor, amountPaidMinor, statementId, supplierId, mode, status, transactionId,
retryable and the latest attemptKey when reporting a retryable failure.

Supported invoice states: paid, open, processing, failed, requires_action and
mandate_revoked. A provider integration must retrieve authoritative attempt outcomes;
stale cached invoice status is not enough to approve another attempt. Native webhook
signature verification and provider-specific recovery/authentication links must be
implemented with that adapter. This common release uses server-side retrieval/polling
and does not invent a universal financial webhook or claim native provider support.

## Verification

**438 full application tests passed, zero failures or skips.** New coverage includes
mandatory admission, explicit consent, provider ownership checks, changed contracts,
monthly timing and due dates, atomic settlement, repeated confirmations, refunds,
failure retries/exhaustion, unknown outcomes, stale attempt evidence, cancellation and
revocation races, rotating queue fairness, missing-provider restart behaviour, private
HTTP endpoints and disabled live collection. Syntax checks passed.

All financial provider interactions were simulated. No real supplier was charged,
no payment method was registered, no existing agreement/rate was changed and no live
provider was selected. Browser visual verification was not performed for these new
controls. The source and portable project are synchronised.

## Remaining deployment work

The deferred provider decision is still required before real collection: choose an
eligible provider for Agentibe's business country, implement/register its adapter,
configure credentials securely, test native hosted setup and signed provider events,
then obtain actual supplier authorisations and run a controlled settlement pilot.

Insufficient funds, authentication challenges, revoked mandates, unreported sales,
bank returns and disputes cannot be eliminated by an application. The system reduces
manual chasing and limits further referral exposure; it does not guarantee collection.
It must not mark a supplier paid merely because an invoice was sent.

Current persistence uses SQLite plus the existing local account store and assumes one
active account-store writer. Transactional database migration, real-provider dispute/
refund handling, reconciliation operations and representative load tests are required
before horizontal scaling or large financial volume. A provider-free simulator pass
does not certify production settlement or million-supplier capacity.

Future-adapter research references, without selecting Stripe: [setup authorisation](https://docs.stripe.com/payments/setup-intents),
[idempotent requests](https://docs.stripe.com/api/idempotent_requests),
[webhook verification](https://docs.stripe.com/webhooks),
[business-country availability](https://stripe.com/global).
