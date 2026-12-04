# Agentibe supplier business assistant

Updated 3 December 2026.

## Implemented journeys

- Supplier entry: Add Agentibe Seller to a phone or laptop before signing in. Native installation appears where the browser supports it; other browsers receive instructions. Private enquiries and alert devices require supplier authentication.
- Buyer offer: Ask this supplier opens a message form. The buyer signs in, reviews the message and explicitly confirms sending. The server derives the supplier and website from the current session's offer; the buyer cannot supply an arbitrary target account.
- Supplier enquiry: Linked buyer conversations display incoming messages and a reply form. A reply requires confirmation and becomes visible in that buyer's Supplier replies inbox. Messages remain linked to the selected offer and supplier.
- Buyer inbox: Supplier replies opens private conversations with manual refresh and further confirmed replies. No automatic enquiry is sent by the AI.
- Business growth: A separate supplier dashboard section contains device setup, reputation guidance, public social profiles and monthly business advice.

## AI connection and data use

Uses the existing server-side OpenAI credential resolver and Responses API; no new key was created or placed in browser code. A live request using synthetic aggregate counts succeeded and produced three actions. API requests use structured output and `store: false`.

Suppliers must opt in before aggregate metrics are sent to OpenAI. These include previous-calendar-month enquiry and published-review counts, unanswered enquiries, available average review rating, and clearly labelled current website/connection/profile counts. Buyer messages, buyer identities, credentials, supplier contact information and social profile URLs are excluded from this payload.

Advice is explicitly a suggestion. It cannot establish website traffic, external reputation, social reach or business verification. The prompt prohibits invented sales guarantees and external research claims. Text is validated and rendered as text, not executable HTML.

## Monthly delivery

Normal `npm start` enables the existing operations worker and the new monthly advice worker. The worker checks bounded supplier batches each minute, skips already-generated reports, and requires saved opt-in. Each report covers the previous complete UTC calendar month and creates a private supplier dashboard notification.

Reports are also available on demand from Business growth. Successful reports are cached once per supplier/month. A concurrent request guard prevents duplicate requests in this server process. Background failures have a persisted six-hour retry delay; interactive retries are limited to once per minute. Turning advice off during a pending request prevents saving its result.

Delivery is in the dashboard, not automatic email. The server must be running. This local SQLite application remains a single-process deployment; a distributed queue/lease is required before enabling multiple workers across servers.

## Alerts and installation limits

Supplier mobile installation reuses the separate Seller manifest and icons. The mobile app checks alerts while open. Existing paired browser extensions supply browser background alerts when the browser runs. Devices can be revoked through the existing device-management page.

Background mobile Web Push, native desktop overlays, App Store releases and OS startup behaviour are not added by this change. Installing a PWA does not grant notification permission or authenticate the supplier.

## Social profiles and reviews

Facebook, Instagram, LinkedIn, YouTube, TikTok and X profile links are stored privately in the supplier's business preferences. URLs must use HTTPS and the correct platform domain; credentials, deceptive hostnames and executable schemes are rejected. Tracking query strings are removed.

These are supplier-provided profile links. OAuth account connections, social posting and external review import are not implemented. Agentibe purchase-linked reviews retain their existing moderation and verification rules and are not merged with external claims.

## Access and operating controls

- Buyer enquiries require buyer authentication, same-origin JSON writes and explicit send confirmation.
- Offer handles are session bound; disabled, stale and read-only pilot connections cannot receive new enquiries.
- Supplier replies require account ownership and a linked buyer enquiry. Buyer inbox queries are restricted by authenticated buyer ID.
- Thread size is bounded, new enquiry creation is capped, and repeat creation for the same buyer/offer reuses the existing thread.
- AI consent and social preferences belong to the company account; website filters do not change ownership.
- Google sign-in remains buyer-only. Supplier and administrator credentials remain separate.

## Verification

Automated coverage includes social URL validation, aggregate-data exclusion, consent, cached monthly reports, concurrent request handling, opt-out during generation, worker retries, cross-account message isolation, pilot/stale connection refusal, and HTTP authentication/origin checks. Live OpenAI connectivity was verified with synthetic data only. Real-device installation, extension alert delivery and visual dashboard review still require manual verification.

API reference: https://developers.openai.com/api/reference/resources/responses/methods/create


## Competitor insights added 4 December 2026

Seller Bot → Business growth → Compare competitors provides an on-demand public-market research flow. Select one registered company website, describe a product or service, choose a city/country/international scope and optionally specify a reference currency and a public offer description. Country and city are prefilled from available company information and remain editable.

Explicit consent covers the selected public website, offering, chosen location and user-entered public description. The feature does not send buyer conversations, account email addresses, API credentials, private sales records or social tokens to OpenAI. It reuses the server-side OpenAI credential resolver. Production servers need their own configured API credential with web-search access; a laptop credential is not copied by Git.

The first Responses API call uses bounded live web search. A second call structures the cited research into a comparison and AI suggestions. Actual completed search and URL citations are required. Reports compare the supplier with up to five suggested businesses; the current compact-generation prompt targets at most three. Columns cover public location/service-area statements, published price and pricing basis, descriptions, and advertised delivery or service turnaround.

Factual cells contain excerpts found in the cited research response, with clickable source links restricted to that business's cited domain. Unsupported excerpts, unrelated citations and missing information become Unconfirmed. The web-search summary is not a raw-page authenticity or business-verification check. Suggested matches, overview and improvement actions remain AI assessments for supplier review. No automatic currency conversion, lowest-price ranking, verified-quality claim or actual-delivery-performance claim is made. The seller's optional description is labelled as a declaration, not independent evidence.

Research runs in an account-private background job and does not block ordinary page requests. The UI polls status and can resume displaying progress after workspace navigation. Completed reports and the latest ten research jobs are stored in the supplier dashboard database. Server restarts interrupt in-flight work; status then explains interruption rather than inventing results. Reports are reused for 24 hours for identical website, offering and location inputs. Limits are three new attempts per supplier per UTC day, a one-minute gap, one active job per supplier and two jobs globally in this single-server process. Failures release concurrency controls and do not save a fabricated report.

The live integration check used only public IKEA Bahrain office-chair research, not private supplier data. After two timeout investigations and compact-output tuning, it returned three suggested competitors, nine sources and one unconfirmed comparison field in approximately 86 seconds. Background jobs accommodate this research time without holding a long browser-to-server request. Final visual review on phone/laptop remains a manual acceptance step.

No competitor is contacted, no account is accessed, and no company website is changed. Background scheduled competitor monitoring is not enabled; monthly advice remains a separate opt-in feature. Moving to multiple server processes requires a durable shared job queue and distributed leases before increasing concurrency.

OpenAI reference: https://developers.openai.com/api/docs/guides/tools-web-search
