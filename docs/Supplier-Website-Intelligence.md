# Agentibe — Supplier Website Intelligence

10 November 2026 · Implemented development slice

## Supplier journey

A supplier submits their website and confirms authority to assess it. The application retrieves public homepage content and up to two linked same-origin About/Contact pages, extracts readable evidence, asks OpenAI to organize business claims, checks available domain/security sources and displays a draft for supplier review. Guided API connection steps follow. This does not activate an account or create a remote API.

## Report sections

- Website activity, product categories, business location/contact and commerce-platform claims, only when supported by exact page quotations.
- Tentative platform hints, kept separate from confirmed product-system compatibility.
- Source URL, quotation, assessment time and page coverage.
- Registration date/status through Verisign RDAP for .com/.net; unsupported TLDs and lookup failures remain explicit.
- Optional Google Web Risk threat-list lookup, enabled only when GOOGLE_WEB_RISK_API_KEY is configured in the server environment. Not connected in the current setup.
- Independent business ratings remain not configured. An empty or missing rating is not a zero rating or a favorable score.
- Supplier verification remains not verified. AI cannot award a trustworthy badge or establish legal identity, quality, fulfillment reliability or website ownership.

## Why this matters

Suppliers get a source-backed business draft and relevant API setup guidance instead of repeatedly typing every website detail. Buyers and admins can later distinguish business claims, domain facts, external reputation and verified transaction evidence. No exclusive-market-position or guaranteed-safety claim follows from the feature.

## Access, source handling and limits

Read-only public HTTPS access; DNS public-address checks and IP pinning; private/local addresses, credentials in URLs and query strings rejected. HTML bytes and request times are bounded. Redirects are blocked; suppliers must submit the final public URL. No login, robots bypass, site scripting or JavaScript rendering. Dynamic sites may provide too little readable HTML and need supplier confirmation or their authorized API.

Website text is untrusted evidence, not AI instructions. Structured AI claims must cite exact text from a retrieved page. No automated tools are exposed to that model call. Source quotations demonstrate provenance, not truth. External threats pause page/AI processing for admin review; a no-listed-threat result is not a fraud clearance.

The local endpoint uses same-origin JSON checks, a single active assessment and a six-assessments-per-hour process limit. Production requires authenticated supplier ownership, per-account quotas, durable evidence storage, retention/deletion rules and review/appeal operations. Current reports are displayed in the session and are not automatically persisted to supplier accounts. No production authentication or independent identity verification is implied.

## OpenAI configuration

Existing project key verified through authenticated HTTP 200 without generation, then one live AI request using fictional fixture website text returned four source-validated claims. The active project reads the previously authorized key via a private ignored work/ai-source.json reference; the secret was not copied into public assets or deliverables. That local reference depends on the original env file remaining available. No real supplier website was assessed during verification.

## Providers still required

Google Web Risk can check known threat lists; it is the Google route to investigate for commercial use instead of non-commercial Safe Browsing. ScamAdviser has a documented API that requires its own access arrangement. Trustpilot Data Solutions provides business profiles/ratings/reviews under provider access and display requirements. These services are not interchangeable: security signals, proprietary trust scores and customer ratings must retain their provider, timestamp and meaning. No ScamAdviser or Trustpilot integration is connected yet.

Sources reviewed 10 November 2026:
- https://docs.cloud.google.com/web-risk/docs/lookup-api
- https://developers.google.com/safe-browsing
- https://api.scamadviser.cloud/docs/
- https://developers.trustpilot.com/data-solutions-get-started
- https://developers.trustpilot.com/api-module-overview/

## Verification and running

63 automated tests pass (9 added for source extraction, quote/source validation, authority/URL rejection, bounded same-origin page discovery, threat review, partial failures, provider gaps, HTML transport and AI request structure). Chrome fixture test verified report rendering, source findings, four guidance steps and explicit Not verified state without page errors. The live AI check used fictional text only; no real supplier or provider reputation result has been certified.

Restart npm start in C:/Users/DELL/Agentify-VSCode, then open /commerce#supply. Enter the website/business details, confirm authority and choose Assess website & prepare connection. The previous running server must restart to load /api/supplier-assessment.
