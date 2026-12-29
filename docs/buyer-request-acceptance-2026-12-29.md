# Buyer request acceptance and remaining launch gates

Subsequent change: [broad search and shortlist](broad-search-shortlist-2026-12-29.md) supersedes the twelve-connection limit described below. Retrieval can now attempt up to 100 eligible connections while presentation remains limited to twelve offers. The earlier test history remains intact.

Implemented locally on 29 December 2026. No Ubuntu deployment or real supplier discovery was performed by these tests.

## The Bahrain example

“List 30 phone sellers in Bahrain with range of price of 30BD. I want to check the best to choose.” requests businesses, not thirty phones. The application preserves the requested supplier count separately, leaves item quantity and unstated purchase details unconfirmed, and asks whether the price is a target or a strict maximum. It asks what matters when choosing rather than claiming a universally verified best seller.

The buyer still confirms quantity, purchase type, sourcing scope and their own location before searching offers. Seller location does not establish buyer location. The review explains the connection limit. Results count distinct supplier identities; multiple offers from one business are not multiple suppliers. An unmet requested count is explicit.

**The current search contacts at most 12 connections, with at most two per supplier. It cannot guarantee thirty distinct sellers.** Larger discovery requires a connected directory and separately bounded paging/enquiry stages. Live fan-out was not increased without supplier API and capacity validation.

## Changes

- Conservative business-count interpretation, including selected English, Arabic, French and Spanish wording and Arabic/Persian digits. This is not a universal language parser.
- Uncertain price targets are not hard ceilings. An explicit later price clarification supersedes earlier vague price wording.
- Transaction, purchase mode, scope and price basis need meaningful source evidence; “compare phones” does not establish “buy”. Unconfirmed values remain null. Case/whitespace differences can be rebound to actual buyer text; invented wording and altered numbers remain invalid.
- Common unsupported pre-search claims of finding/verifying suppliers or placing orders are replaced with a truthful response. This bounded check cannot prove detection of every hallucination.
- One model repair attempt is allowed within the original conversation deadline. Strict validation remains required. A second invalid result fails explicitly while retaining the conversation/manual path.
- Monthly and annual rental budgets are distinct from subscriptions.
- Late results cannot replace a new request or an edited submitted form.
- Editable supplier search terms are bounded to 500 characters, separately from the full description and structured requirements. Actual catalogue keyword effectiveness still needs supplier acceptance.

## Verification

Offline scenarios exercise the real validator, scope filter and comparison code for goods, services, vehicles, property and land in twelve sample locations: Manama, Dubai, Accra, Lagos, Nairobi, Cape Town, London, Paris, Mumbai, Tokyo, São Paulo and Sydney. Offers and provider replies are synthetic; these tests do not establish local supplier availability.

`npm run test:buyer:requests` runs the focused scenario suite. Full results are in `work/buyer-global-root-final.log`, `work/buyer-global-web-final.log` and `work/buyer-global-browser-final.log`.

Final counts: 98 focused request checks; 811 passing application tests with four PHP-dependent skips; 18 passing contract checks with two PHP-dependent skips. The full web run passed 105 checks; after the subsequent bounded-search-term change, all 30 affected buyer/matching/gallery checks passed again across desktop, 390px and 320px. Both native web bundles rebuilt. Connector inventory matches 157 approved sources and the live report hashes match the current interpretation modules.

`npm run buyer:acceptance` prints the live-test plan without sending requests. Add `-- --live` to run twelve synthetic prompts using the existing configured AI provider, with two simultaneous cases at most. `--env-file=<private-file>` explicitly selects an existing credential source without displaying or copying its key. No supplier calls, customer messages, orders or payments are made. Reports under ignored `work/` record source hashes.

The final real-model run passed **12/12 cases** using `gpt-5.4-mini`: Bahrain seller discovery, explicit phone purchase requirements, quoted prices that are not a budget, Dubai rent, Ghana land, Nairobi app development, Tokyo interpreting, Arabic/French/Spanish requests, instruction-shaped input and a later buyer correction. A successful run is not a statistical guarantee or exhaustive multilingual evaluation.

Earlier reports are preserved: the default workspace credential returned HTTP 401; the user-selected credential returned `model_not_found` for `gpt-5-mini`; the first supported-model run passed 8/12 and the second 11/12. Grounding and bounded repair were changed in response. The final report is `work/buyer-live-acceptance.json`; prior reports and logs retain their suffixes.

The selected account exposes `gpt-5.4-mini`. Responses, structured-output and low-reasoning support were checked against the [official model documentation](https://developers.openai.com/api/docs/models/gpt-5.4-mini). **Configure an available `OPENAI_MODEL` explicitly on Ubuntu. This work did not change production configuration or silently replace application defaults.**

## Before production

Run live acceptance under the actual Ubuntu service configuration after deployment. Complete real goods/service and asset acceptance, catalogue query checks, concurrent load, source freshness, supplier media/capability checks and existing email/backup/device gates. Understanding a place name does not establish worldwide supplier coverage, verified asset location, current stock or final cost.

The selected real credential is in tracked `.env.example`. Its working value differed from current Git HEAD during the safe check. No credential values were printed, copied into source, committed or pushed by this work. Keep it out of commits: use a protected private environment source and restore template placeholders before release.
