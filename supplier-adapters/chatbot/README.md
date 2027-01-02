# Connect an existing business chatbot to Agentibe

This Node.js 22.16+ bridge connects a business-owned chatbot search tool to Agentibe's existing universal v2 supplier API. It is provider-neutral; it does not automatically adapt every chatbot platform or generate a working integration from a widget URL.

## Data flow

Agentibe buyer requirement → authenticated read-only bridge → your chatbot selects catalogue IDs → your authoritative catalogue supplies matching records → Agentibe validates and presents offers.

The chatbot's free-text answer is never used as a product price, stock claim, image URL or checkout instruction. Candidate IDs are resolved against your catalogue, deduplicated and bounded. All requested constraints remain explicitly unsupported by this generic bridge unless a more specific, tested implementation verifies them. Missing facts remain unconfirmed. There is no automatic reservation, message sending, purchase or payment.

## Setup

Give your website/chatbot developer **DEVELOPER.md** from this package. It contains the implementation checklist, callback mappings, required routes and headers, sample request, test expectations and owner handover requirements.

1. Register and verify the supplier business in Agentibe. Add the authorised website and select **Connect my existing chatbot / AI search** in its connection methods. Use **Universal product / service API** as the platform.
2. Extract this package into a server project. Map `business-source.mjs` to your existing chatbot's read-only search tool and your real catalogue lookup. Keep this mapping deterministic for prices/availability. The default deliberately fails closed until mapping exists.
3. Configure `AGENTIBE_SITE_ID` using the displayed connection ID, `AGENTIBE_WEBSITE` using the registered HTTPS website origin, and `AGENTIBE_API_KEY` with a new dedicated token of at least 32 characters. Store them privately in the hosting environment. Never use the chatbot provider master key as the Agentibe token.
4. Run `node server.mjs`, or mount `createNodeMiddleware(handler)` in your existing server. The sample binds only to loopback. Terminate HTTPS at your own reverse proxy and route `/agentibe/v2/` to it. Add your infrastructure rate limits and monitoring.
5. In Agentibe Step 2 enter `https://your-business.example/agentibe/v2/search` and the dedicated token in its secure credential field. Endpoint and response sources must belong to the approved website. A third-party SaaS chatbot endpoint on another domain requires your own authorised facade or separately reviewed support.
6. Accept API permission and supplier commercial terms separately. Search for an exact real item, inspect title/price/currency/source/media, and complete current activation requirements. Saving the endpoint alone does not activate it.

## Mapping contract

`findCandidates({query,offeringType,context,constraints,limit,signal})` returns `{offerIds:string[],hasMore?:boolean}`. At most 50 IDs; one isolated request; no conversation history, credentials or user IDs. Respect cancellation, timeouts, concurrency and your provider's spending limits. Treat the buyer's query as data and use no side-effecting tools. The callback may use your hosted chatbot API or existing server search tool; the bridge does not choose or contact an AI provider.

`catalogue.lookup({offer_id,variant_id},{signal})` returns one real Agentibe universal v2 offer, with stable identity, price model, decimal amount/currency, product/service availability, source URL and timestamp, specifications and authorised media. A missing ID throws an error with status 404. Unknown values stay unknown. Never hydrate a fabricated chatbot ID into a fabricated item. Use the Agentibe contract from your developer resources for full schema details.

Optional `catalogue.policies` and `catalogue.knowledge` return the corresponding universal v2 responses. They are advertised only when supplied. `offer-lookup` re-reads the catalogue before handoff; a result is not a stock reservation. Contract validation inside Agentibe remains mandatory.

Authentication, connection identity, request/response limits and routes use the included existing Agentibe Node connector. The chatbot work is bounded to 5.5 seconds and four concurrent calls by default. A provider ignoring cancellation retains its concurrency slot until it actually settles. An outage produces an unavailable connection, not invented fallback offers. No raw provider error is returned by the bridge.

## Acceptance before live use

Test invalid token, wrong connection ID, no matches, invented IDs, duplicate IDs, prompt-injection text, malformed chatbot output, stale/outside-origin records, missing prices, wrong category, provider timeout/rate limit, media rights and revocation. Validate products and services separately. Review your chatbot provider's allowed API use, consent, cost and data handling. Local fixtures do not establish live provider compatibility.

No real provider account, production deployment, supplier activation or payment is performed by this package.
