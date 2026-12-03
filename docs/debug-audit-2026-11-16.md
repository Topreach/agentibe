# Agentibe application debug audit

Completed: **16 November 2026**, Asia/Bahrain. Active application: `C:\Users\DELL\Agentify-VSCode`.

The current development audit is complete. Eight confirmed issues were fixed and regression-tested. This result is not a claim that every possible defect has been eliminated or that the project is ready for unrestricted production launch. The remaining product/integration limits below are material.

## Confirmed fixes

| ID | Severity / area | Reproduced or confirmed problem | Applied correction | Source |
|---|---|---|---|---|
| F01 | High — account access | Unverified passwords and existing sessions could survive a verified Google email-ownership claim. | Authoritative Google claims revoke the prior unverified password and all previous sessions, including repair of older auto-linked accounts on their next Google login. Workspace authority requires the hosted domain to match the email domain. | [backend/src/buyer-auth.mjs](C:/Users/DELL/Agentify-VSCode/backend/src/buyer-auth.mjs:12) |
| F02 | High — Buyer Bot reliability | A real, completed OpenAI response was rejected because optional currency/unit-price fields lacked separate evidence entries. | Recover evidence only from exact explicit currency codes and price-basis phrases. Unsupported optional values remain unknown; invalid supplied evidence and unsupported core requirements still fail validation. A delivery city is not silently accepted as a search area. | [backend/src/buyer-conversation.mjs](C:/Users/DELL/Agentify-VSCode/backend/src/buyer-conversation.mjs:10) |
| F03 | High — server availability | An unexpected asynchronous exception outside a route-specific catch could reject the request handler without a safe HTTP response. | Catch handler failures at the HTTP server boundary, return a safe 500 with a request ID, withhold private error details and keep later requests working. | [scripts/dev-server.mjs](C:/Users/DELL/Agentify-VSCode/scripts/dev-server.mjs:145) |
| F04 | Medium — guest access/cost controls | A guest that had used its first search could continue through AI endpoints without the required sign-in. | Both buyer-chat and buyer-brief enforce the spent-guest check before AI processing. The frontend offers the same sign-in invitation for these 401 responses. | [scripts/dev-server.mjs](C:/Users/DELL/Agentify-VSCode/scripts/dev-server.mjs:68) |
| F05 | High — supplier administration | Registered suppliers that had not opened their dashboard did not yet have the account-domain record required for a correction query or suspension. | Admin actions can initialise the already-registered supplier from its saved registration draft before applying the authorised decision. Unknown supplier IDs remain rejected, and no live connection is granted. | [scripts/dev-server.mjs](C:/Users/DELL/Agentify-VSCode/scripts/dev-server.mjs:28) |
| F06 | High — monitoring reliability | Stale/invalid publications at the front of a bounded monitoring batch could indefinitely starve later valid connections. | Use a persistent, advancing row cursor and bounded scan window, preserving the existing per-pass query limit and two-check concurrency. | [backend/src/connection-health.mjs](C:/Users/DELL/Agentify-VSCode/backend/src/connection-health.mjs:22) |
| F07 | Low — page structure | The active web and extension shells contained six elements with the same plan-count ID. | Retain one ID per shell. Runtime browser checks found no duplicate IDs on served screens. | [public/app.html](C:/Users/DELL/Agentify-VSCode/public/app.html:3) |
| F08 | Low — startup diagnosis | Every startup error used the same vague port-conflict message. | Report EADDRINUSE with the actual local port and existing-server guidance; other startup failures retain a safe error code. No unrelated process is terminated automatically. | [scripts/dev-server.mjs](C:/Users/DELL/Agentify-VSCode/scripts/dev-server.mjs:146) |

F01 behaviour: after an authoritative Google claim, the account uses Google sign-in; its previous unverified password is deliberately invalidated. No real account was migrated during tests. Existing affected accounts are repaired when their owners next complete Google sign-in. Password recovery and an authenticated Google-to-password setup flow remain separate work.

## Validation results

- **205 automated regression tests passed**, zero failed/skipped. Coverage includes account isolation, passwords/sessions, signed Google identity validation, buyer input and image validation, supplier assessment evidence, adapter contracts, pilot approval, snapshot changes, health outages/recovery, merchant attribution, refund/commission arithmetic, support access and admin settings.
- All **50 active JavaScript/module files** passed syntax checks.
- Public browser sweep: **14 routes × three widths = 42 layouts** (1440, 390, 320 pixels). No page JavaScript exceptions, active duplicate IDs, broken images or horizontal overflow. The unauthenticated buyer-support API correctly returned 401 and displayed the sign-in screen; that expected response is not a runtime defect.
- Authenticated browser suite: admin login, buyer complaints, admin-to-buyer and admin-to-supplier replies, correction queries, confirmed suspension, all ten original admin views at four widths. No real buyer/supplier records were changed.
- Admin configuration browser suite: all four configuration subsections at five widths (1440, 1024, 768, 390, 320), saving and credential redaction, sample template previews, template selection retention, supplier search/pagination and commission-paid columns.
- Pilot/health browser suite: request → approval → activation, automatic supplier status/notification updates, buyer retrieval, API outage/recovery, paused search removal and blocked read-only checkout handoff.
- `npm audit --omit=dev`: **zero known production-dependency vulnerabilities** reported at audit time. This is a dependency-database result, not a complete security certification.
- Portable archive inspected for env files, databases, vault keys, work data and key-shaped strings: none found. Secret values were not printed.

## Existing OpenAI integration

The application already has one credential resolver that supports its configured external env-file pointer. The initial generic presence check missed that pointer; the audit corrected its inspection to use the actual application resolver. No new key, provider or credential source was created or written.

Existing OpenAI model access returned HTTP 200. Three small, synthetic conversation-generation attempts used the same existing credential and configured/default `gpt-5-mini` model. The first two exposed the optional-evidence validation problem. The saved synthetic response passed offline replay after F02, and the final live request completed HTTP 200 with a validated brief. Final recorded usage: 843 input tokens and 1,070 output tokens. No real buyer conversation, supplier credential or company data was sent in these tests. Exact total cost was not calculated.

The implementation continues to handle refusals, incomplete output and application evidence rules. Schema-constrained output alone does not establish the truth of supplier or purchasing claims; see [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses).

## Remaining launch requirements and boundaries

| Priority | Area | Current boundary / next required work |
|---|---|---|
| High | Native surfaces | The downloaded extension is a development shell; its code explicitly blocks live API use. The browser extension preview is a hosted web surface, not proof of a connected installed extension. Native desktop/Android/iOS release packages remain coming-soon work. |
| High | Supplier-specific Buyer Bot answers | The conversation layer helps form demand and explicitly lacks supplier-search tools. Full product/policy/review/order Q&A grounded in selected authorised supplier payloads is not wired into this conversation service. Do not claim that this is fully implemented. |
| High | Real supplier pilots | Adapter tests use mock or isolated authorised fixtures. A 3–5 real-supplier pilot still needs actual endpoints, permission, credentials where required and authority evidence. No real supplier was activated by this audit. |
| High | Production data and concurrency | The account/financial domain still uses a JSON file plus separate SQLite stores. This is not a transactionally unified, distributed million-supplier architecture. Concurrent independent server/CLI writers require a single-writer operating policy until shared transactional storage/locking is implemented; coordinate CLI financial/account changes with the running service. Load, backup/restore and multi-process durability tests remain outstanding. |
| High | Financial activation | Buyer payments remain on supplier sites. Live collection/withdrawals remain disabled by instruction. Merchant reports still require authoritative confirmation or operator reconciliation; native Shopify/WooCommerce reporting plugins, automatic order verification and a selected billing provider are not fully deployed. Admin receipt records do not move money. |
| High | Account and operator protection | Supplier company-domain matching is not mailbox or business-ownership verification. Production email verification, account recovery and administrator MFA are not complete. The current server listens on loopback; internet deployment requires a proper HTTPS/reverse-proxy and access-control deployment plan. |
| Medium | Quotations and bookings | Quotation drafts exist; delivery/acceptance in buyer conversations and native booking/milestone flows remain unconnected. Current attributed commercial handoff supports one selected offer line, not a universal mixed-supplier cart. |
| Medium | Email delivery | SMTP can be saved and connectivity/authentication verified, and 12 templates can be edited/previewed. Automatic event-to-email dispatch, retries, delivery/bounce handling and operational notification policy remain unconnected. In-app support and notices are working. |
| Medium | Language coverage | Locale selection, direction helpers and browser-supported homepage translation exist. Browser translation availability varies; complete translation coverage across all dynamic account/dashboard screens and languages has not been certified. |
| Medium | Scaling and abuse controls | AI/assessment limits and health routing are bounded development safeguards, not a global distributed scheduler or complete abuse-prevention system. Buyer/support snapshots retain some bounded windows; only the supplier directory currently has full server-side pagination/search. |
| Low | Legacy copies/artifacts | Retired `public/admin.html` and `public/commerce.html` contain generated-widget duplicate IDs. They are not served by active routes; `/admin-preview` returns 404. A nested older project copy also exists. These were retained rather than silently deleted; use the active project root named above. |

## Reproducing verification

From the active VS Code project root:

```powershell
npm ci
npm test
npm audit --omit=dev
npm start
```

`npm ci` is needed on a fresh source copy; the working installation already contains the pinned dependency. The SQLite experimental warning is a runtime notice, not a failed test or port conflict. An EADDRINUSE startup means another process owns the selected port; inspect that process rather than stopping unrelated Node applications.

Browser audit helpers and synthetic live-AI diagnostics are retained in the Codex workspace for traceability. They are not included in customer runtime bundles. Source/package synchronization includes the fixes and new regression tests, without credentials, local databases, vault keys or audit backup files.
