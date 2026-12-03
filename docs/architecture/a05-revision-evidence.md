# Agentibe A05: revision-bound connection evidence

22 November 2026.

## Implemented

- New canonical connection-revision/1 fingerprint binds account, website ID/URL,
  configuration, installer family, environment, offering declaration, API permission
  record and credential version. Object-key ordering is canonical so harmless key
  reordering does not invalidate evidence. Arrays retain order deliberately.
- Dashboard tests record connection-test-report/1, configuration and permission
  revisions, actual test suite supplier-live-search/1, contract baseline reference,
  checked/not-checked observations, timestamp and stale state.
- A live search passing is not reported as lookup, company-information, policy or
  checkout-attribution verification. Those remain not_checked until actually exercised.
- Changed configuration/permission or rotated credentials cannot reuse a passing
  report; fresh dashboard/operator reads match only the current scoped fingerprint.
  In-flight changes visible at completion record configuration_changed/stale instead
  of a pass. Reports from another account/site cannot be copied into current eligibility.
- Existing operator review/activation and live registry gates consume the strengthened
  fingerprint. Permission changes after review stop approval/live routing. Historical
  test records remain stored; no supplier business or financial history is deleted.
- Added internal JSON Schema for reports and included the critical revision/dashboard/
  operator modules in the reviewed 22-source inventory.

## Compatibility and migration

Existing old-format fingerprints lack the new scope/permission binding and are not
silently promoted. Older saved passing reports therefore need a fresh live test;
changed/old operator snapshots need a new review before activation. Catalogue keys
and supplier accounts are preserved. Compatible current wire APIs and connector
packages were not renamed or republished by this stage.

Unspecified legacy environment is labelled legacy_unspecified, not silently treated
as production. Full environment-specific installation management is later lifecycle
work. API permission revocation enforcement beyond evidence invalidation still belongs
to the authorisation lifecycle; this fingerprint is not a replacement for access checks.

## Verification

378 full-application tests passed, zero failures/skips, Windows / Node 24.14.1.
Seven focused revision tests plus an operator-gate integration cover stable keys,
scope isolation, permission/config changes, credential rotation, in-flight change,
honest observations and exclusion from live routing. Actual reports also pass the
new internal schema in the focused rerun. Source hash inventory passes for 22 files.

No real supplier records, keys or payments used. Linux/macOS hosted runners were not
executed. No production activation, billing or new public package publication.

## Remaining work

Shared authorisation/setup lifecycle and recoverable installation come next under
B01/B02/B04. Authenticated capability/limit observation, freshness policy, automatic
capability routing, V28 cancellation and full upgrade/rollback remain open. A05
provides the revision binding needed for observations; it does not claim they are all
collected or automatically acted upon already. The full production release gate remains open.

Files: backend/src/connection-revision.mjs, backend/src/supplier-dashboard.mjs,
contracts/universal-v2/test-report.schema.json, backend/test/connection-revision.test.mjs.
