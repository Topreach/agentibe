# Agentibe: repeatable supplier pilot checks

Stage date: 2026-11-16. Status: tooling and fixture validation complete; no real supplier pilot performed.

## What changed

The active VS Code project now includes a local operator tool, `scripts/pilot-check.mjs`, and a bounded probe service. It reads existing authorised registry connections and queries only their existing read-only search adapters. It does not discover arbitrary websites, activate suppliers, create buyer checkout handoffs, generate commission entries or enable payments.

The tool offers four commands:

```powershell
# Run in C:\Users\DELL\Agentify-VSCode
npm run pilot:check -- list
npm run pilot:check -- template --output work/pilot-plan.json

# Edit the plan using a real authorised registry connection and known search items.
npm run pilot:check -- probe --plan work/pilot-plan.json --output work/pilot-report.json --operator-id YOUR_OPERATOR_ID --confirm-read-only

# Record evidence and reviewer details in the report before checking completeness.
npm run pilot:check -- review --report work/pilot-report.json
```

Output files must be new; existing plans/reports are never overwritten. The tool reads existing account, onboarding, credential-vault and approval records. It never prints credentials or raw supplier response bodies. Configure credentials through the supplier dashboard. A failed command exits with a generic safe message; check the plan, flags, filesystem permissions, current approval and output path. An empty registry is reported without creating a supplier.

## What a probe establishes

Each plan contains one registered connection, one to five named scenarios and one to three sequential samples per scenario: at most fifteen searches. Requests require an explicit category, transaction, buyer/supplier scope, query, quantity and buying mode. Empty country fields in the generated template must be completed; they are not guesses about the user's location.

The report records aggregate offer/image/video/source/confirmed-cost counts, coverage flags, unsupported filters, connection status and observed p50/p95 search timings. It omits full product descriptions, API credentials, offer/referral tokens and request destinations. Scenario names are operator-entered text and should avoid sensitive information. The four-second search deadline and small-sample percentiles do not prove worldwide performance.

All six acceptance checks start **pending**: search accuracy, browser image rendering, optional video, evidence-backed answers, equivalent comparison and failure resilience. A returned image URL is not a passed browser test. A returned supplier statement is not verified stock, quality or delivery.

An operator must attach an evidence reference and notes to every check, record reviewer/time, and mark each passed. Only optional video may be marked `not_applicable`, with supporting evidence and explanation. Review rejects stale reports older than seven days, mismatched registry configurations and search scenarios that did not return offers. `operator_attested` means the local review record is complete; it does not authenticate the evidence or activate the supplier. Existing operator approval, current-account/configuration checks and activation remain separate. Repeat the probe after connector changes, configuration changes or a failed scenario.

Failure tests must use the controlled harness or a supplier-approved sandbox. Do not disrupt a real supplier's production API to simulate downtime. Browser rendering and Q&A semantics require their own evidence; the probe does not automatically run a browser or incur OpenAI requests.

## Additional adapter improvement

Adobe Commerce PaaS search now requests `media_gallery` with the `ProductVideo.video_content` fragment, maps safe video URLs/preview images, skips disabled gallery entries, deduplicates media and caps presentation at four images and eight videos. Supplier media approval is still required. Adobe SaaS is still explicitly unsupported by this PaaS connector.

This follows Adobe's documented [media gallery query](https://developer.adobe.com/commerce/webapi/graphql/schema/products/queries/products). The mapping is tested with HTTP fixtures, not a real Adobe merchant. Shopify retains its existing video mapping. WooCommerce and BigCommerce native video remain marked unmapped; custom adapters can expose optional video through the shared contract.

## Results and remaining dependency

- The complete final suite passes **229 tests**, including eight new pilot/Adobe tests.
- CLI checks verify safe template creation, overwrite refusal, no implicit registry creation and explicit read-only acknowledgement.
- The actual local registry inventory returned **zero connections**. No live supplier query was attempted and no supplier status changed.
- No OpenAI API requests or financial actions were made in this stage.

The next real acceptance run needs an authorised supplier website, its saved and approved dashboard connection, and known products/services to check against. The supplier URL question is pending; API keys belong in the dashboard.

## Files

`backend/src/pilot-probe.mjs`, `scripts/pilot-check.mjs`, `backend/src/adobe-media.mjs`, `backend/src/connections/extended-drivers.mjs`, `backend/test/pilot-probe.test.mjs`, `package.json` and `docs/pilot-check.md`. The living research register and portable VS Code package are updated with this stage.
