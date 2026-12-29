# Agentify retrieval foundation

Historical foundation overview: several implementation boundaries below have since been completed. For current launch status and acceptance gaps, see the [29 December release register](../docs/launch-implementation-2026-12-29.md), [PostgreSQL runtime](../docs/postgresql-runtime-release.md), and [shared backup operations](../docs/shared-backup-operations.md).

Version 0.3.0 · 9 November 2026

This is runnable server-side foundation code, separate from the inline visual prototype. It is not a production release or a live inventory integration.

## Included

- OpenAI Responses-based text and explicitly supplied image requirement extraction, with structured output and buyer-text evidence checks.
- Goods, vehicle, property and land profiles with different comparison fields and next actions.
- A source-backed listing/presentation contract; unknowns remain unknown.
- Driver authorization/category/location routing, bounded fan-out, deadlines and partial results.
- Separate price buckets for currency and price basis. A bucket does not imply identical assets, quality or complete costs.
- Rights-gated image/video/document metadata. The code does not fetch, render or generate listing media.
- WooCommerce, Shopify and standard custom-search drivers, plus an optional Node.js seller bridge. See [Seller Connections](SELLER-CONNECTIONS.md).
- Thirty-two offline tests and an explicitly fictional four-category fixture demonstration.

## Run

Use Node.js 22 or newer. From this directory:

```text
npm test
npm run demo
node src/cli.mjs --coverage
node src/cli.mjs --brief "I want to rent a two-bedroom apartment in Lagos. My monthly budget is NGN 1500000."
```

The brief command makes a live OpenAI call. It reads the existing approved workspace `.env.local` three levels above `src/ai.mjs`, or an already supplied `OPENAI_API_KEY` environment variable. The secret is not included in this deliverable. `OPENAI_MODEL` can select an alternative compatible model; the documented initial default is `gpt-5-mini`.

The selected API key has a 30-day expiration. Deployments need their own approved secret management and renewal; do not copy the key into browser code or commit it.

## Actual verification

Thirty-two offline tests passed. One real OpenAI text extraction succeeded after an initial restricted-network DNS failure and an authorized retry with network access. The successful request correctly returned property/rent, the stated budget/currency, source-quoted bedrooms/location and buyer-review status. Budget-period handling and a shorter first-question instruction were added afterward and covered structurally/offline; no second billable call was made.

No supplier connection is configured. `--coverage` therefore reports `no_connected_sources` rather than manufacturing offers. `--demo` uses fixtures labeled fictional; it does not perform a live search. The live brief is a draft, not a search or purchase.

## Next implementation boundaries

Three read-only connection routes are implemented, but no actual supplier has been configured or activated. Provide a real consenting supplier's API/access and mapping before enabling a driver. Search drivers must apply supported hard filters and disclose unsupported ones; the present engine enforces category, transaction and supplier geography only. Exact normalized local-area labels are temporary and do not implement Maps/radius matching. No currency conversion, landed-cost calculation, identical-asset deduplication, AI ranking, media player, video analysis, supplier action, account system, public HTTP server or prototype-to-backend connection is implemented.

Before production: complete runtime schema validation, source/field provenance, per-category hard filtering, registry ownership, approved media hosting/rights, authentication, quotas, secret management, deployment/network policy, logging/privacy controls, acceptance checks and real-source evaluations. The current prototype's growth numbers remain targets and labeled examples.

See the accompanying retrieval and comparison blueprint for the proposed full system.

## Guided supplier API setup (v0.3.0)

Supplier profiles now produce account-linked disabled drafts and platform-specific access guidance. `--supplier-setup profile.json` prepares a plan; `--generate-connector profile.json` writes a credential-free Node.js connector starter for custom backends. Generated code is not installed automatically and awaits a real product-search mapping. Automatic detection, authenticated account ownership, credential intake and activation services are not yet implemented. See the Supplier API Setup Guide in the parent outputs directory.

## Supplier accounts — v0.4.0

See [Supplier Accounts and Oversight](../Agentify-Supplier-Accounts-and-Oversight.md). Guided supplier-controlled API setup is the default for custom systems. Internal account services now track attributed sales, commission adjustments, reviews and admin cases. Enabled drivers require an active account and accepted connection; pass --accounts path/to/store.json to connection CLI commands. This is a trusted internal domain API with development JSON persistence, not deployed authentication, webhook verification or payment settlement. All 43 automated tests pass.
