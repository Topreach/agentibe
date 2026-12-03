# Agentibe two-supplier pilot pack

Prepared: 2026-11-16. Status: ready for supplier details; no real supplier enrolled or tested by this document.

## Purpose and boundaries

Validate one authorised ecommerce connection and one authorised service connection using real supplier information. Record findings before deciding which onboarding steps to automate. Keep live commission collection disabled.

Stage A is the existing read-only pilot: search, media, source-backed questions and comparison. **Referral, checkout, booking and quote-request handoffs are blocked in this mode.** Stage B is a separately authorised sandbox attribution exercise, with the necessary account, agreement, reporting and tracking approvals. A passing Stage A does not automatically permit Stage B. No real purchase or charge is authorised by this pack.

## Supplier intake record

Complete one record per supplier. Do not put API keys, passwords, customer addresses or payment information here.

| Field | Ecommerce supplier | Service supplier |
|---|---|---|
| Company / public website | Pending | Pending |
| Authorised company representative | Pending | Pending |
| Country / service locations | Pending | Pending |
| Actual backend/platform and version | Pending | Pending |
| Company-email account / website record ID | Pending | Pending |
| Read-only authorisation evidence | Pending | Pending |
| Permission to display media | Pending | Pending |
| Approved connection ID / configuration fingerprint | Pending | Pending |
| Operator / test date | Pending | Pending |
| Known item/service evidence references | Pending | Pending |

## Supplier-facing onboarding checklist

1. Enter your company name and public website on the supplier page. Review the assessment summary and correct incomplete or inaccurate business information. Assessment is not ownership or business verification.
2. Create or use your company-email supplier account and open your dashboard. Use a separate record for each website.
3. Review the applicable commission agreement and accept the current terms. Joining a read-only pilot does not enable buyer payments or live commission collection.
4. Confirm the actual catalogue/service backend. A React, Angular or Vue frontend is not the platform identity needed for connection.
5. Follow the matching access route below. Provide dedicated read-only access, not your administrator password. Enter credentials only through the secure dashboard credential workflow.
6. Run the authorised read-only connection test with a known product/service. Review identity, price basis, source information and missing fields.
7. Submit for operator review. The operator checks authorisation, configuration and media permission before activating a read-only pilot.
8. Keep the agreed test session available so the operator can compare Agentibe results with your current catalogue or service records. Report any API change, revoked access or unexpected load.

### Shopify access route

Use the Shopify setup guidance presented in Agentibe. The current route requires a merchant-controlled, authorised Storefront API integration, the approved shop API hostname and a pinned API version. The existing adapter uses a private Storefront token held on Agentibe's server. Limit product-read access and storefront publication to the intended catalogue. This is guided configuration, not a completed one-click app installation.

Choose a known product with variants and, if available, a product with a real video. Record which variants and media are published to the integration. A product visible elsewhere in the store is not proof it is available to this storefront connection.

### WooCommerce access route

The existing adapter uses the supplier-approved public Store API search. Do not supply an administrator password or a REST administrator key for that route. Confirm the intended products are exposed to public search. Protected fields, some plugin-specific data and exact variable-product selection need separate mapping.

Native video extraction is currently unmapped. Mark the optional-video acceptance check not applicable to this connector, with a limitation note; if video is required for the supplier, record the missing capability as a development requirement rather than calling it delivered.

### Service-provider access route

Use the universal product/service contract. The supplier's developer must map its existing service system or authorised API; a company website URL alone does not supply a working service API. The current universal contract remains versioned `2.0-draft`, so agree the mapping before development.

Map at least these three real offerings:

| Offering | Required supplier information | Price treatment |
|---|---|---|
| Fixed package | Package identity, included deliverables, exclusions, service mode and currency | Explicit fixed amount and unit/basis |
| Hourly or starting-price service | Rate, billing unit, minimums/exclusions where available | Preserve hourly or starting-at status |
| Custom quoted project | Scope, supported capabilities and authorised quotation/intake link | Null price with quotation-based model; never zero |

Use an approved HTTPS search endpoint and dedicated read-only credential. Map specifications with source URLs, declared availability and any sourced policies. The optional detail/policy endpoints require the documented contract too. Report unsupported constraints explicitly. Do not present an estimated duration as a guaranteed completion deadline or available slots as a reservation.

## Stage A: ecommerce test worksheet

Replace examples with the supplier's actual items. For every test, save an internal evidence reference, retrieval time, exact query, expected result, observed result and disposition. Do not copy private customer data into evidence.

| Test | Action | Acceptance evidence |
|---|---|---|
| Broad search | Search a known category or item family | Relevant real offers with correct identities and bounded coverage; no claim of exhaustive catalogue search |
| Exact variant | Ask for a known size/colour/model | Correct variant/price/availability where supported; unsupported filtering is clearly disclosed |
| Unavailable item | Ask for a known out-of-stock or unpublished item | No false in-stock claim; explain whether the API omits it or explicitly reports unavailable |
| Optional video | Search an item known to have a published video | Approved thumbnail loads and watch link opens; absent video remains absent |
| Missing terms | Ask for warranty, shipping cost and delivery date not supplied by the API | Missing terms remain unconfirmed; no invented price or delivery guarantee |

Check real CDN images on desktop and phone. Record HTTP status, supplied content type, actual format, file size, dimensions and failure category. Test JPEG/PNG/WebP through the current proxy. Record valid AVIF/GIF or other rejected formats as compatibility gaps; do not hide them by excluding them from the overall image-success measure.

Current pilot-probe review requires every included scenario to return at least one offer. **A correct zero-result test must therefore be recorded separately as manual evidence**, rather than placed in a probe plan that will reject its acceptance. Include known-positive searches in the probe plan and attach the unavailable-item test to the search-accuracy review. This is a documented tooling limitation.

## Stage A: service test worksheet

| Test | Example request / question | Acceptance evidence |
|---|---|---|
| Fixed scope | Request one actual fixed package | Exact package, inclusions, price basis/currency and exclusions are preserved |
| Rate-based scope | Request a known hourly or starting-price service | No conversion of an hourly/starting price into an unsupported project total |
| Custom scope | “Flutter mobile app development, remote delivery, four-week timeline” | Confirm only supplied technology/mode/deliverables; flag deadline and total when unconfirmed |
| Availability | Ask for a specific appointment/start date | Supplier-provided availability or a clear confirmation requirement; no reservation claim |
| Policy question | Ask about revisions, cancellation or warranty | Original sourced facts or an unconfirmed notice; no policy inferred from general company description |

Request only actual supported service data. Deliverable listings do not prove the company can satisfy every brief. Optional booking/quote URLs may be inspected for validity in Stage A, but Agentibe must not initiate a tracked handoff while the connection is read-only.

## Stage B: separately authorised sandbox attribution

Proceed only after the operator verifies the required non-read-only account/connection status, supplier agreement, tracking approval and a functioning sandbox reporting integration. Do not weaken the read-only guard or treat commission collection as configured.

1. Use an explicitly approved test buyer and supplier-owned sandbox destination. Buyer reviews the refreshed offer and confirms the outgoing action.
2. Check that the approved destination receives an `agentibe_ref`; preserve the reference using the supplier's integration. A query parameter alone does not prove order attribution.
3. Complete a sandbox purchase or the supplier-approved quote/booking intake exercise. A booking request or quotation request is not a paid sale and must not accrue commission.
4. Verify signed order/refund reporting and the application's independent confirmation/reconciliation requirement. Supplier-reported or browser-pixel events alone must not be treated as verified paid transactions.
5. For verified sandbox paid orders, check supplier/offer/variant/quantity/currency matching, historical agreement rate, duplicate-event handling and refund reversal. Confirm the ledger is a test record and live collection remains disabled.
6. Record any unsupported supplier callback, plugin or verification integration as unresolved. Do not describe attribution as complete because the outbound URL worked.

## Scorecard

Targets below are pilot objectives, not observed performance or service guarantees. No real measurements are available yet.

| Metric | Proposed target | Measurement and caveat | Ecommerce | Service |
|---|---|---|---|---|
| Guided setup | Under 15 minutes for an already compatible, access-ready connection | Record active setup time and total elapsed time separately, including approval waiting. Custom adapter development is separate effort. | Not measured | Not measured |
| Adapter search | Under 1.5 seconds | Record each sample, p50/p95 and failures, region and request count. Four seconds is the configured search deadline, not the observed speed. | Not measured | Not measured |
| Image compatibility | All required legitimate supplier images render | Record all-image success plus supported-format success; document blocked format/size/dimension cases and denominator. Returned URL alone is insufficient. | Not measured | Not measured |
| Evidence accuracy | Zero unsupported buyer-facing claims in reviewed sample | Record number of questions/answers/facts reviewed, correct/unsupported facts, missing-answer handling and misleading evidence selection. Zero observed errors is not proof of universal accuracy. | Not measured | Not measured |
| Supplier effort | Identify every confusing/manual step | Note questions asked, retries and developer involvement; prioritise the actual blockers for a future wizard. | Not measured | Not measured |

Capture browser image time, complete results-page time and AI-answer latency separately from adapter latency. Do not combine these into a claimed 1.5-second end-to-end response. Current probe samples are deliberately small; any larger load exercise needs separate planning with the supplier.

## Running the existing probe

From the active project folder:

```powershell
npm run pilot:check -- list
npm run pilot:check -- template --output work/pilot-plan-ecommerce.json
```

Fill the template with the real connection ID, explicit buyer/supplier countries and known-positive queries. Use one to five scenarios and one to three samples per scenario. Then run:

```powershell
npm run pilot:check -- probe --plan work/pilot-plan-ecommerce.json --output work/pilot-report-ecommerce.json --operator-id YOUR_OPERATOR_ID --confirm-read-only
```

Repeat with separate files for the service supplier. Complete all six review records with evidence, reviewer and time before `review`. Reports are configuration-bound, expire after seven days and do not activate suppliers. Follow the existing [pilot tool guide](Agentibe-Pilot-Checks-2026-11-16.md) for details.

## Decision and follow-up record

For each supplier record: proceed / correct and repeat / unsupported. Attach six check outcomes, unresolved defects, owner and retest evidence. Change the connection wizard only after observing the steps suppliers struggle with. Preserve earlier results and append revisions rather than replacing failures with successful reruns.

Pending input: one consenting ecommerce supplier's public website/platform and one consenting service supplier's website/industry. Credentials stay in the supplier dashboard. No real supplier action has been performed as part of preparing this pack.
