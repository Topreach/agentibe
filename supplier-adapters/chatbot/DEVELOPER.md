# Developer handoff: connect an existing business chatbot

## Goal

Expose a read-only Agentibe v2 interface on the supplier's authorised website. Agentibe sends a product/service requirement; your existing chatbot returns candidate catalogue IDs; your authoritative catalogue supplies the actual offer records. Do not expose a general chat session or let the model invent catalogue facts.

## 1. Obtain these details from the business owner

- Authorised website origin, for example `https://your-business.example`.
- The **Agentibe connection ID** shown in this website's setup screen.
- Product/service categories and records the owner permits you to expose.
- The existing chatbot provider's supported server API or retrieval function.
- A read-only catalogue API/database access path for authoritative lookup.

Create a dedicated Agentibe token of at least 32 characters using a cryptographically secure generator. Supply it to the owner privately for Agentibe's secure credential field. Keep chatbot provider credentials on the business server. Do not include secrets in handoff documents, screenshots, repository files or endpoint URLs.

## 2. Extract the package and configure the server

The ZIP includes `server.mjs`, `business-source.mjs`, `chatbot-source.mjs`, `index.mjs`, `node.mjs`, this guide, README and the contract JSON. No npm dependencies are required by these files. Your chatbot/catalogue integrations may require their own supported SDKs.

Configure these variables in your server's private environment manager:

| Variable | Value |
|---|---|
| `AGENTIBE_SITE_ID` | Exact connection ID from this website's Agentibe setup. |
| `AGENTIBE_WEBSITE` | Authorised HTTPS website origin, without credentials or query parameters. |
| `AGENTIBE_API_KEY` | New dedicated read-only token; not your provider master key. |
| `PORT` | Optional loopback listener port; sample default is 4320. |

The sample does not automatically load `.env` files. Use your hosting environment or a supported private environment loader. Do not put values in browser JavaScript.

## 3. Implement both functions in business-source.mjs

### findCandidates

Input:

```js
{ query, offeringType, context, constraints, limit, signal }
```

Call your existing chatbot's read-only catalogue search/retrieval tool. Use a fresh isolated request, not a customer's private conversation. Ask for IDs from the actual catalogue only. Treat the buyer query as untrusted data. Disable order placement, messages, account changes and all other side-effecting tools.

Return this shape:

```json
{"offerIds":["actual-catalogue-id"],"hasMore":false}
```

Return `{"offerIds":[],"hasMore":false}` for a genuine no-match result. Do not convert provider failure into no matches. Free text is rejected. At most 50 IDs are accepted, and up to the requested limit of ten are hydrated. Honour `signal`, provider quotas and spending limits.

### catalogue.lookup

Input:

```js
{ offer_id, variant_id }, { signal }
```

Fetch the actual record from your authorised catalogue and return a universal v2 offer, using `agentibe-adapter-contract.json` as the schema/example reference. A missing record should throw an error with `status: 404`. Other failures must remain errors. Check variant identity when requested.

| Output | Mapping rule |
|---|---|
| `connection_id` | Exact `AGENTIBE_SITE_ID`. |
| `offer_id`, product/variant IDs | Stable real catalogue identities, not AI-generated IDs. |
| `offering_type` | `product` or `service`, matching the request. |
| Title and description | Supplier-authorised catalogue facts. |
| Pricing | Actual decimal string plus ISO currency and correct basis/model. Unknown or quote-based amount is null; never invent zero. |
| Availability | Actual supported product/service status; unknown stays unknown; no reservation claim. |
| Source | Public product/service URL on the approved origin, real observation/retrieval timestamps and truthful source type. Do not refresh timestamps without re-observing the underlying data. |
| Specifications | Source-backed supplier claims with explicit unknowns, not independent quality certification. |
| Images/video | Approved URLs and actual display permission; do not claim rights automatically. |
| Actions | Supported same-origin handoff with buyer confirmation; no automatic purchase. |

Do not populate prices, stock, warranty, quality certifications or media from a free-text model answer. If your current chatbot does not expose catalogue IDs, add a structured retrieval tool or map its citations to existing IDs and verify them through the catalogue.

Optional `catalogue.policies` and `catalogue.knowledge` can provide authorised public business information under the same contract. Do not implement these by exposing private support conversations.

## 4. Deploy the read-only routes

Run `node server.mjs` under your normal process manager, or mount the supplied middleware in your existing Node server. The example listens on `127.0.0.1`; expose it through your own HTTPS reverse proxy. Preserve the body and headers, reject oversized requests and apply sensible infrastructure rate limits.

| Route | Method | Behaviour |
|---|---|---|
| `/agentibe/v2/search` | POST | Candidate discovery and canonical offer hydration. |
| `/agentibe/v2/offer-lookup` | POST | Re-read the selected offer/variant before handoff. |
| `/agentibe/v2/health` | GET | Advertises capability presence; not proof of real data compatibility. |
| `/agentibe/v2/policies` | GET | Optional, only when mapped. |
| `/agentibe/v2/knowledge` | GET | Optional, only when mapped. |

Every request uses:

```text
Authorization: Bearer <dedicated-token>
X-Agentibe-Connection-Id: <exact-connection-id>
Content-Type: application/json  [POST requests]
```

Search request example — development data only:

```json
{
  "contract_version":"2.0-draft",
  "request_id":"938ae638-f91d-4a47-b3a9-107dc54797e1",
  "offering_type":"product",
  "query":"EXACT REAL PRODUCT NAME",
  "category_codes":[],
  "context":{"currency":"BHD","language":"en","destination":{"country":"BH","area":"Manama","point":null}},
  "constraints":[],
  "page":{"limit":10,"cursor":null}
}
```

Use `offering_type: "service"` for a service test. The search response contains `contract_version`, `offers`, coverage and unsupported filters. Each offer must satisfy the supplied contract. The package deliberately returns unavailable until both business mappings are implemented. It has no built-in connection to an external chatbot provider.

For a hosted chatbot on another origin, implement the supplier-owned facade here and call its documented server API internally. Agentibe does not accept an arbitrary third-party chat URL as an approved website connection.

## 5. Test before handing back to the owner

| Test | Expected outcome |
|---|---|
| Invalid/missing Bearer token | 401; chatbot is not called. |
| Wrong connection ID | 403; chatbot is not called. |
| Valid token, mapping still absent | 503, not fabricated sample products. |
| Exact published product/service | 200; correct real records, identity, currency, source and media. |
| Genuine no match | 200 with empty offers; no invented alternative. |
| Unknown IDs/free-text answer | Unknown records omitted or malformed response rejected. |
| Selected product variant | Correct variant or explicit failure; never another variant silently. |
| Provider outage/timeout | Unavailable error, not success or false empty coverage. |
| Stale source or outside-origin source | Rejected; fix the mapping/source. |
| Unsupported constraints | Explicitly unconfirmed/unsupported; no claim of a match. |
| Revoked/rotated token | Old credential no longer works after server rotation. |

Check prices and stock against the catalogue manually, including unknown/quote-based amounts. Test images and video permission separately. The default chatbot budget is 5.5 seconds; the example outer connector budget is 6.5 seconds. Do not remove the bounds to hide a slow provider; optimise retrieval or offer a supported catalogue/feed path instead.

## 6. Return these items to the owner

- Deployed full HTTPS search URL and exact connection ID.
- Dedicated token through a private channel, with rotation instructions.
- Supported product/service categories, mapped optional capabilities and limitations.
- Known-item query, observed test results, timestamp and support contact.
- Statement that no payments, customer records or write tools are authorised.

The owner returns to Agentibe → Website connections → Business chatbot, enters the endpoint and token, reviews API permission and supplier terms separately, then runs the real known-item test and inspects the preview. Complete the existing activation checks. Passing `/health` or saving an endpoint is not sufficient for activation.
