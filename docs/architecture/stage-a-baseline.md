# Stage A: A01 inventory and A02 contract baseline

21 November 2026. Implemented development tooling; runtime behavior unchanged.

## Scope and status

A01 inventories whitelisted connector code, public example contract, package versions
and source hashes. It reads no supplier secrets, environment files or account data.
A02 captures JSON Schema draft 2020-12 and OpenAPI 3.1.1 review artifacts, golden
goods/services fixtures, negative cases and actual normalizer/Node-handler checks.
These are internal review snapshots of `2.0-draft`, not a frozen stable API or public
download replacement. A03 decisions and full A04 cross-language conformance remain open.

## Actual baseline

Node init 0.3 / runtime 0.2: maintained npm package, terminal sign-in and snapshot source.
WordPress 0.2: Woo catalogue/public service pages with plugin lifecycle evidence.
PHP 0.1: runtime foundation only. Python and further packages remain planned.
Recorded historical 343 passing Windows tests do not certify every family or OS.

Read `contracts/universal-v2/inventory.json` for exact source hashes and package versions;
`profiles.json` records observed path/header/limit differences without guessing endpoints.

## Drift requiring explicit decisions

| ID | Observed difference | Next owner |
|---|---|---|
| DRIFT-01 | PHP identity header differs from backend/Node/WordPress | A03/A04; PHP before release |
| DRIFT-02 | Node request cap 16000 bytes versus proposed 16384; no unified limit profile yet | A03 |
| DRIFT-03 | Engine accepts search phrases up to 500 characters, Node handler rejects over 200 | A03 |
| DRIFT-04 | Backend accepts up to 20 response offers; Node/WordPress return at most 10 | A03 |
| DRIFT-05 | Node decimal amount mapping allows 4 fractional digits; PHP 6; backend decimal parser has no common precision bound | A03 |
| DRIFT-06 | Node legacy health uses lookup/verified_orders keys versus proposed offer_lookup/verified_order_events manifest | A03 |
| DRIFT-07 | Node source deadline uses Promise.race; timeout alone does not cancel an uncooperative source task | D05/J02; V28 |
| DRIFT-08 | availability_requires_confirmation and key-ID/limit negotiation are design proposals, not current shared wire requirements | A03 |
| DRIFT-09 | Identity syntax and maximum lengths differ across Node and WP/PHP | A03 |
| DRIFT-10 | Normalizer converts exact wire decimal amounts to Number for display; exact ledger arithmetic is separate | A03 price-boundary review |

## Validation boundaries

Schema checks wire shape. Existing normalizer checks cross-field/domain semantics
including identity, approved origin and service slot ordering/timezone. Transport
checks DNS/private network safety separately. JSON Schema URI format alone is not
SSRF protection. The reference knowledge timestamp is an instructional placeholder;
fixtures use an explicit synthetic timestamp without changing the public reference.

Optional unknown fields remain allowed for compatibility. Proposed availability/key-ID
extensions are not made mandatory by this snapshot. Profile-specific limits are not
silently unified. The conformance harness is internal and does not issue network calls
or activate/bill a supplier. Negative test payloads contain synthetic data only.

## Run

    npm run test:contracts

Install locked development dependencies with `npm ci` if needed. Ajv 2020 and
ajv-formats are dev-only; no new runtime dependency is imported by the application.
Use focused contract checks followed by the normal regression suite for shared changes.

Primary tooling references: https://ajv.js.org/json-schema.html and
https://ajv.js.org/guide/formats.html (checked 21 November 2026).

## Execution evidence

- 18 focused conformance tests, including 8 language-neutral negative scenarios
  shared as JSON, 7 offering shapes and actual Node runtime/file-source responses.
- Full regression: 361 tests passed, zero failures/skips on Windows / Node 24.14.1.
- The 17-source hash inventory check passed. Linux/macOS workflow is defined, not executed.
- A01 complete: scope-controlled inventory and explicit drift/ownership register.
- A02 complete as internal draft baseline, with schemas, OpenAPI, public-reference
  snapshot and executable fixtures. This does not freeze stable v2 or enforce new
  schemas on existing runtime requests.
- A03 pending: resolve observed identity/limit/precision/capability semantics with
  explicit compatible decisions. A04 started with Node harness only; WordPress/PHP
  cross-language execution and full release conformance are not complete.

Shared fixture files are independent of Node and can be consumed by PHP/Python
ports. `reject_at: semantic` must pass structural validation first, then fail the
actual semantic normalizer; compiling schemas eagerly prevents invalid schemas
from being mistaken for successful negative tests.

## Reproducibility

    npm run contracts:inventory
    npm run test:contracts

The inventory command reads only its exact source allowlist. An intentional source
change needs review of the drift/status record before refreshing hashes with
`node scripts/capture-connector-inventory.mjs`. The helper never updates capability
claims automatically. Contract validation uses locked devDependencies Ajv 8.20.0 and
ajv-formats 3.0.1. The application runtime imports neither validator.

Hosted CI definition: `.github/workflows/connector-contracts.yml`, Node 22/24 on
Ubuntu/Windows/macOS. Defining that matrix is not evidence of remote execution.
