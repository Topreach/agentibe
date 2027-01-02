# Existing business chatbot / AI search connection

Implemented locally, 2 January 2027. Not yet committed, pushed, deployed or accepted against a real third-party chatbot provider.

## Supplier workflow

In Supplier dashboard → Website connections → selected website, choose **Business chatbot**. Agentibe records `chatbot_api` as the guidance method and uses the existing universal product/service API protocol. The choice is available in both local and shared runtimes through the common connection-method catalogue.

Download the developer bridge from that panel. Configure a supplier-authorised endpoint on the registered HTTPS website, a dedicated Bearer token and the displayed Agentibe connection ID. Save through the existing secure credential workflow. Run a known-item connection test and inspect the returned records. Existing supplier verification, API permission, accepted commercial terms, routing and activation requirements still apply; this change bypasses none of them.

The public API guide includes a chatbot section at `/supplier/api-guide#chatbot-api` and a full developer handoff at `/supplier/api-guide#chatbot-developer`. The connection panel includes expandable developer instructions and a copyable brief scoped to the selected website/connection, without credentials. The package is `/downloads/agentibe-chatbot-bridge.zip`; rebuild with `node scripts/build-chatbot-bridge.mjs` after changing its sources.

## What runs

Buyer requirement → Agentibe universal request → authenticated supplier bridge → supplier chatbot finds catalogue IDs → authoritative catalogue lookup supplies real offer records → Agentibe validates and presents them.

`supplier-connectors/node/node-connector/chatbot-source.mjs` provides a reusable source for the existing Node connector. `supplier-adapters/chatbot/` contains the server example, fail-closed business mapping stub and instructions. The downloadable ZIP includes eight files: connector, middleware, bridge source, server example, mapping stub, README, DEVELOPER.md and contract. The developer guide contains callback mapping rules, private environment configuration, routes/headers, a sample request, negative-test expectations and owner handover requirements.

The developer supplies `findCandidates` for the business's existing chatbot retrieval/search tool, and `catalogue.lookup` for authoritative product/service data. An existing compatible endpoint needs no new bridge. A widget URL, arbitrary chat-completion endpoint, provider master key or natural-language answer is not sufficient. Hosted systems on another API origin need an authorised same-origin facade or separately reviewed support; automatic arbitrary cross-origin proxying is not introduced.

## Evidence and limits

- The chatbot returns bounded candidate IDs, not authoritative prices, stock, URLs or purchase instructions. Duplicate IDs are collapsed; missing catalogue IDs are omitted; malformed replies fail closed.
- Catalogue lookup preserves actual decimal prices, currency, description, specifications, approved media, availability and source evidence. Source origin and timestamps are checked, and Agentibe's existing full offer normalizer remains the final validation boundary. These are supplier claims, not independent quality certification.
- Generic requested constraints are labelled unsupported, rather than assumed satisfied. Source freshness is bounded to seven days; even fresh records do not reserve stock or guarantee today's price.
- At most 50 candidate IDs are accepted and up to the requested limit of ten are hydrated. There is no unlimited crawl or negotiated pagination support. The generic bridge does not prove exhaustive search.
- Requests are isolated; no account identity, session history, credentials or write tools are passed to the chatbot callback. Query text can itself contain details the buyer typed; developers must apply their provider's data-handling controls.
- The work deadline defaults to 5.5 seconds and concurrency to four. The example outer connector deadline is 6.5 seconds, within the normal transport deadline. Provider callbacks must obey cancellation. A provider ignoring it retains its slot until it actually settles, rather than allowing unbounded overlapping work.
- Provider errors are sanitised. Outages return unavailable, never fabricated fallback offers. Optional policies and knowledge are advertised only if mapped. No checkout, messaging, customer-record access, write operation or payment provider is added.

The implementation reuses existing same-origin HTTPS transport restrictions, credential storage, connection ownership, revocation and per-request eligibility checks. A chatbot connected through this route does not replace those checks.

## Validation

```powershell
node --test backend/test/chatbot-source.test.mjs backend/test/sandbox-connection-matrix.test.mjs test/supplier-wizard.test.mjs test/api-guide.test.mjs
npm --prefix mobile run test:sandbox:connections
```

The sandbox matrix now includes `chatbot-api` alongside the prior ten methods. Its fictional provider searches fixture names for IDs and resolves them through the new bridge and real Agentibe connection/buyer APIs. This validates bridge/transport/presentation integration, not external model behaviour or commercial readiness. Unit coverage includes canonical product media, quote-based services, free-text rejection, malformed/invented IDs, stale/outside-source evidence, bounded input, credential/identity rejection, timeouts and concurrency protection.

Before live rollout: map the intended real chatbot provider and catalogue, validate no-match and outage behaviour, confirm provider permission/costs, test token rotation and revocation, and run both a genuine goods and service enquiry with the supplier's authorisation.
