# Node connector local pilot 0.1.0

19 November 2026. First implementation milestone for the maintained package strategy.

Implemented: standalone private Node runtime package, Web Request handlers for Next App Router, Node/Express-compatible middleware, safe project initializer with dry-run/conflict checks/rollback of newly created files, thin Next routes or separate loopback server, structured JSON snapshot source, goods/service conversion, company knowledge/policies, authenticated health, same-website identity checks, bounded request/result limits, exact decimal strings, deadline responses and safe errors.

Source and initializer: supplier-connectors/node/node-connector and node-init. Package names are local/private and not published on npm. New supplier dashboard setup remains retired; this is not presented as the completed owner no-code journey.

The source is a small approved catalogue snapshot (2 MB/2,000 records), explicitly feed_snapshot, not a live million-product database search connector. Framework installation cannot automatically map arbitrary databases. Initializer leaves catalogue empty and does not issue credentials or activate a supplier. Existing connection IDs and secrets must be configured server-side for a controlled test.

Validation: six package integration/negative tests, actual loopback HTTP search, Next Web Request interface, rerun/conflict handling; goods/services and knowledge accepted by current Agentibe normalizers. Whole-app regression and actual Next build evidence are recorded in the master register after running them. No live supplier, payment event, browser approval or activation performed.

Remaining before owner release: browser pairing and secure credential provisioning; actual host/source adapters and visual mapping; dependency install/deploy automation; reviewed Express application mounting; installer update/uninstall; distributed rate limiting and broader concurrency/load tests; public registry/distribution ownership; actual novice test. Native Woo/Shopify paths remain separate. Runtime deadline cannot stop an arbitrary source's uncancellable background operation.

## Completed validation

326 application tests passed, zero skipped. Runtime and initializer both successfully npm-packed. The packed runtime (not a directory symlink outside the Turbopack project root) installed into an isolated Next.js 16.4.6 / React 19.2.0 test app. Actual production build succeeded. Started the built server, verified 401 unauthenticated, 403 wrong website, service search and offer lookup, then stopped it. Snapshot fixture only; not a real external merchant or browser visual test. Goods and service offers plus company facts passed the actual Agentibe normalizers.
