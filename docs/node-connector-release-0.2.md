# Agentibe Node connector 0.2.0 — completed supported release

19 November 2026. The first maintained connector family is implemented for the supported matrix below. This is a locally distributed, tested release, not a claim of universal database compatibility or production merchant certification.

## Supplier journey

Supplier dashboard → Websites & APIs → selected website → Set up Node connector → Review connection terms → approve API use and website-specific commission → create temporary installation code → download/unzip connector → run `node node-init/cli.mjs install` → guided installation → deploy/restart → Test connection.

The installer asks for the project path, Agentibe origin, expiring code and either an existing source JSON file or a real item/service entered interactively. The installation code is single-use and expires after ten minutes. The permanent key is generated locally, sent to Agentibe over HTTPS (loopback HTTP is development-only), stored encrypted in Agentibe's existing vault and saved only in the supplier's private server configuration. It is not returned in browser JSON or printed in commands. API authorisation and commission acceptance remain separate, versioned approvals.

## Implemented

- Maintained @agentibe/plugin runtime and @agentibe/init CLI, version 0.2.0; local tarballs and a complete downloadable ZIP with runtime integrity manifest. Registry names are not publicly published.
- Next App Router thin route generation for app and src/app; Node HTTP sidecar; Express-compatible middleware that retains unrelated application routes.
- Dry-run/conflict checks, safe path checks, runtime dependency installation, guided source entry, protected secret file and Git-ignore entries. Rejects unsupported package-manager/workspace layouts rather than silently rewriting them.
- Read-only search, exact offer lookup, approved company information and policies, authenticated health; goods/service mapping with source-backed specifications, optional HTTPS image/video references and proper pricing units.
- Current shared v2 wire format, snapshot provenance/freshness, unknown stock/cost/terms, unsupported-filter reporting, bounded payload/results, per-instance rate and concurrency guards and deadline responses.
- Persistent hashed pairing codes, expiry/supersession/replay/concurrency controls, account/site isolation, fingerprint checks against changed setup/terms, encrypted credential delivery and no automatic publication.
- Installer diagnostics; version metadata stored on deployed tests and shown in setup; update notice comparison; update using a trusted new bundle; restart/test instructions.
- Disconnect revokes Agentibe access; uninstall revokes before removing unchanged mounts/dependency; edited catalogue is retained. Edited application mounts stop removal for review. A changed retained secret file keeps ignore protection. Lost pairing response can revoke by its generated credential; failures never activate a supplier.

## Supported matrix and boundaries

Verified runtime: Node 24.14.1. Packages declare Node 22+, but Node 22 has not been separately certified in this stage. Actual Next.js 16.4.6 App Router and Express 5.1.0 fixtures passed. Installer supports standalone npm projects. Edge, static export, Pages Router, arbitrary Next base paths, other package managers, monorepos and multi-tenant source layouts need separate compatibility work.

First source: owner-maintained catalogue snapshot, up to 2 MB / 2,000 records, checked within seven days. Reading the file during search does not make its price/stock live; the response explicitly says feed_snapshot. It is not a million-product database connector. Additional live database/CMS/search adapters are separate source integrations. Unknown service scope/price period stays unknown; hourly rates retain per-hour units.

Next requires deployment/restart after install/update. Express can use the standalone loopback connector routed through its HTTPS gateway or have the middleware mounted by its developer. The installer does not blindly rewrite an unknown Express entrypoint or configure every hosting provider. Per-instance request limits do not replace a shared deployment gateway's multi-instance limits.

Search installation does not activate the supplier, prove business reliability, collect buyer funds or implement verified paid-order callbacks. Existing operator approval, commission ledger and disabled live billing remain intact. Remote HTTPS merchant deployment, browser visual QA and novice timing studies were not performed. Controlled fixtures contain test products/services only; no real supplier credentials or account records were modified.

## Validation evidence

- 336 whole-application tests passed, zero failures/skips.
- Actual local npm artifact install, browser-approved HTTP pairing against the authenticated Agentibe service, vault encryption/account isolation, doctor, update and uninstall.
- Expired/replayed/concurrent codes; failed dependency install; lost response recovery; edited-mount preservation; unsupported package-manager rejection; unknown values and source-backed specification/pricing assertions.
- Actual initializer-generated Next route passed production build; built server passed authentication, wrong-website rejection, service search and offer lookup.
- Actual Express application passed authentication, goods/media search and unrelated-page continuity.
- Actual Agentibe normalizers accepted goods, quotation services and company facts.

Release sources: supplier-connectors/node/; server pairing modules under backend/src/node-*; owner page public/node-connect.*. Download public/downloads/agentibe-node-connector.zip. Documentation/designs remain the source of scope; version metadata is supplier-reported diagnostic evidence, not trust certification.

## Next family

Proceed to WordPress/WooCommerce by extending the existing plugin pilot, reusing this pairing/lifecycle approach where appropriate. Do not describe planned WordPress update/pairing support as already complete. Add further Node data-source adapters when a concrete supplier source is selected.
