# ResultScale AI supplier acceptance

Public read-only inspection: 29 December 2026, Bahrain time. Owner supplied `https://resultscaleai.com` for service and product acceptance. No account, supplier connection, credential, quote request, download, order or payment was created.

## Observed public evidence

| Source | Observation | Limit |
|---|---|---|
| [Homepage](https://resultscaleai.com) | HTTPS responded successfully; response headers identify Next.js | Frontend/framework identity does not establish a compatible supplier API |
| [Services](https://resultscaleai.com/services) | Publishes mobile/web/application, AI/chatbot and plugin development, plus cybersecurity consulting | Quote-request services; no confirmed price/currency or deadline was established |
| [Rendered apps page](https://resultscaleai.com/apps) | After client-side loading, showed one Security-category application, Sectop | Initial HTML alone showed loading/empty states; acceptance must wait for the real catalogue |
| Public `/api/apps`, observed from the rendered catalogue | Returned an array with one app, ID `d9ad32e9-3135-458f-b245-af54bd89fc75`; app fields include identity, descriptions, category, version, media and APK URL | No price/currency fields observed; do not assume free, invent a price, or classify an APK link as a completed purchase |
| [Pricing](https://resultscaleai.com/pricing) | HTTP 200, but no usable offer pricing was established by the public inspection | A successful HTTP response is not evidence of a purchasable priced offer |
| Footer `/apps/taskflow-pro` link | Returned HTTP 404 | Do not use footer product names as known-positive catalogue fixtures |

The domain supplies a service and digital-product test candidate. It does not establish physical-goods coverage. Public text is supplier-provided evidence, not business verification, endorsement or confirmation of fulfilment.

## Connection path

The public `/api/apps` array is not the Agentibe universal v2 search response. Entering that URL in the existing-API wizard does not make it compatible. Use the existing [Next.js integration starter](../supplier-adapters/nextjs/README.md), mapped to the supplier's actual backend, with a dedicated server-side token and the exact approved website identity.

The product mapping needs supplier-approved commercial semantics: known price/currency and billing basis, or an explicitly supported alternative. Keep unknowns unknown and do not relabel an unpriced download as a quotation-based paid product merely to satisfy validation. Services need real offering identities, source-bound capabilities, approved quotation action URLs, service location/mode and declared currency/price model. Map only facts the supplier confirms.

Required before activation: supplier registration/company-email verification, accepted commission/API-use terms, website authorization, approved media rights, a saved connection revision, a known-item test and operator approval. None was completed by the public inspection. Catalogue approval does not enable commercial reporting or collection.

## Acceptance cases

| Case | Input/action | Required observed result |
|---|---|---|
| Service positive | Ask for a Flutter mobile-app development quotation | Match the mapped published capability, preserve quote-based terms and show unknown delivery/price details |
| Service negative | Ask for an unsupported technology or guaranteed deadline | Disclose unsupported/unconfirmed constraints; do not invent capability or delivery |
| Digital product positive | Search Sectop using its actual mapped app identity | Return the correct source, category and variant/version context with truthful commercial fields |
| Missing product | Search for a non-catalogue item; separately inspect the stale footer link | Honest no-match/unavailable result, without using footer names as fabricated offers |
| Details/media | Open the real item's source and approved images | Same supplier origin, no private URLs, truthful missing media; no APK download is needed for catalogue acceptance |
| Enquiry | Buyer approves a staging service enquiry and supplier replies | Correct tenant, exact request context, durable messages and actual intended email delivery if enabled |
| Account isolation | Use separate buyer/supplier sessions and a second test account | Cross-account/private/admin access denied |
| Failure | Supplier API timeout/auth failure or revoked connection | Other suppliers remain usable; the failed source is disclosed and cannot silently stay published |
| Commercial sandbox | Use a supplier-approved priced test offering/order source | Attributed order independently confirmed; duplicates/refunds/reconciliation pass before live collection |

Run these on isolated staging accounts and keep the evidence date, exact connection revision, expected source records, observed results and screenshots private where account data appears. The current production observation of zero connections must change through authorized onboarding, not fixture seeding.

## Device order

Owner reports both Android and iPhone are available and GitHub Xcode is configured. Android was not connected when last checked. Start with the two prepared debug APKs on an authorized Android phone, retaining existing app data; do not uninstall to bypass signing/version conflicts. Follow with observed hosted iOS builds, signing/TestFlight and the iPhone acceptance path after login/deletion submission gates are resolved. No installation or device pass is claimed yet.
