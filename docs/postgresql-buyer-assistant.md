# PostgreSQL Buyer Bot assistance

8 December 2026. Shared Buyer Bot chat, request extraction and grounded offer Q&A now use PostgreSQL identities, request budgets and capacity leases. This closes one shared-runtime gap; it does not activate a production PostgreSQL launcher or approve the complete cutover.

## Routes

The shared composition handles `POST /api/buyer-chat`, `/api/buyer-brief`, `/api/offer-answer` and `/api/buyer-followup` before its unsupported-route boundary. It uses the existing validated Responses API functions and evidence-selection contract. Buyer input, prior assistant text, attachments and supplier content remain untrusted data. AI request extraction does not search suppliers or initiate orders. Buyer messages and images keep their existing size/signature limits.

The guest allowance is checked against shared account storage before invoking AI. A spent guest search requires buyer sign-in on either application instance. Selected offer/session ownership and exact selection ID are validated for follow-ups. Selection is checked again after answering; a changed selection is rejected rather than replacing a supplier or presenting a stale answer. Returned evidence must map to supplier facts; invented evidence identifiers are rejected.

## Credentials and configuration

Reuse Agentibe's existing OpenAI key through the shared process's protected `OPENAI_API_KEY` environment configuration. The new shared path does not look up SQLite admin settings, `.env.local` or `work/ai-source.json` as a fallback. No new key is created, and the key is never returned to browsers. `OPENAI_MODEL` retains the existing integration's behaviour. Tests inject a non-real key and simulated Responses API; no live API call or buyer data transmission is made by the migration tests.

## Multi-server safeguards

Hashed actor/address counters and a platform counter live in PostgreSQL's existing bounded auth-limit table. Valid attempts, including provider failures, consume the hourly budget. Raw buyer addresses, prompts and credentials are not stored in those counters. Default limits are 30 attempts per buyer/hour, 60 per address/hour and 300 across the platform/hour. Shared concurrency defaults to four AI requests, with 60-second database leases and a 55-second combined provider deadline. The factory's `buyerAiOptions.limits` can configure these pilot limits; all app instances must use one consistent policy. These defaults are spending controls, not evidence of million-user throughput.

Provider errors and missing credentials return a generic 503 without exposing provider messages or secrets. Invalid input, cross-origin requests, guest sign-in requirements, rate/capacity pressure and stale selections preserve their appropriate HTTP statuses. Capacity leases are released after completion/failure, and expired lease owners cannot clear a newer node's slot.

## Verification and remaining release gates

Five real PostgreSQL integration cases exercise validated chat/brief responses, attachment rejection, CSRF, shared guest allowance, concurrency across two app pools, shared per-buyer throttling, safe key/provider failure, grounded answers, exact focus retention and stale/invented evidence rejection. All provider responses are simulated. Live credential validity, response latency and real supplier Q&A still require later configured acceptance tests.

The current website still starts with SQLite/JSON. Its staging supplier import has succeeded, but native shared-device notification delivery, supplier connection/pairing integrations, merchant attribution/billing, remaining private admin operations and a reviewed production bootstrap remain cutover gates. Do not switch systemd `ExecStart` based solely on the schema, supplier import or this component's tests. Reconcile a fresh source backup before any eventual cutover.
