# Agentibe A04 cross-language conformance

22 November 2026. Shared contract execution extended to PHP and WordPress.

## Implemented and corrected

- PHP PDO/Kernel fixture loads all seven golden product/service pricing shapes into
  a real SQLite database, retrieves them through the actual read-only connector,
  and validates results with the same JSON Schema and Agentibe semantic normalizer.
- Publication, tenant and soft-delete exclusions, exact source money/units, company
  information, policies, wrong identity/key/variant, malformed JSON, methods and result
  bounds are exercised. Explicit unsupported contract versions now fail. Omitted
  legacy versions still work, as verified by a compatibility fixture.
- WordPress plugin PHP harness output passes those same schema/normalizer checks.
  The harness separately executes 64 plugin behavior assertions. Empty service
  specifications previously serialized as [] instead of {}; corrected to an object.
- WordPress private connector patch 0.2.1 is packaged with matching version header,
  lifecycle version, release metadata/digest, server download route and dashboard
  latest-version notice. Old 0.2.0 versioned artifact remains available unchanged.
- CI now provisions PHP 8.4 with mbstring/PDO SQLite and explicitly requires that
  runtime for the cross-language jobs. A configured missing PHP fails rather than
  silently counting as a pass. Hosted runner execution remains pending.

## Actual execution evidence

370 full-application tests passed, zero failed/skipped, on Windows / Node 24.14.1.
The shared suite contains 20 contract tests, including the two cross-language tests.
Portable native PHP 8.4.27 executed PDO/Kernel and plugin-harness checks.

Additionally ran the patched plugin in real WordPress 7.1.5 and WooCommerce 11.3.0
under official Playground, PHP 8.3.36 with SQLite/WASM. Real WP REST routing and Woo
Store API returned a product and service, optional media URLs and public information;
wrong authentication/private pages stayed excluded. Those actual responses, including
policies and knowledge, passed shared structural and semantic validation. Service
specifications were an object and reported connector version was 0.2.1.

The reviewed 19-source inventory and PHP syntax checks pass. Versioned download
bytes are checked against release SHA256 by the HTTP integration suite.

## Scope and remaining work

This is contract compatibility evidence, not production merchant, MySQL/PostgreSQL,
multisite, browser/media playback or all-framework certification. WordPress services
remain approved quotation pages; PHP covers the seven pricing models through its
PDO fixture, not a claim that WordPress implements those seven service packages.
The real WordPress run uses an isolated test fixture, not a supplier account.

Linux/macOS hosted CI was defined but not executed. PHP's installer/lifecycle remains
unfinished. No supplier data, live credentials, payments or activation was used.
Automatic authenticated capability/limit observation and dispatcher integration,
V28 uncooperative-task cancellation, and full production release gates remain open.

Next: A05 configuration/test-report revisions, then wire capability/limit observations
only to the exact authorised website revision. Do not infer capability support from
version strings or mark supplier active merely because these tests pass.

## Reproduce

Set AGENTIBE_PHP_BINARY to a trusted PHP executable with mbstring and PDO SQLite.
Run npm run test:contracts and npm test. Without PHP, optional local cases are skipped
and must not be recorded as conformance passes. CI explicitly configures required PHP.
See contracts/universal-v2/profiles.json and test/conformance/cross-language.test.mjs.

Real WordPress fixture execution and emitted response validation were recorded in
work/a04-wp-runtime-check.mjs and work/check-a04-wp-report.mjs in this workspace.
Its cached Playground/Woo dependencies are not included in portable source bundles.
PHP CI provisioning follows the action's official documentation:
https://github.com/shivammathur/setup-php (checked 22 November 2026).
