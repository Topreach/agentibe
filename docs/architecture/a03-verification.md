# Agentibe A03 implementation and verification

21 November 2026. Compatible draft contract policy implemented; stable v2 not declared.

## Changed

- Canonical X-Agentibe-Connection-Id now reaches the PHP Kernel through both Laravel
  and plain-PHP wrappers. Legacy X-Agentibe-Site-Id remains accepted. Conflicting IDs
  fail, even when one header names the correct website.
- Shared universal request builder rejects oversized queries, excessive/invalid
  constraints and serialized UTF8 payloads before supplier HTTP. Defaults are 200
  UTF16 query units, 30 constraints, 100-character names, 10 results and 16000 bytes.
  Native platform query behavior stays unchanged. Required intent is not truncated.
- Builder supports validated smaller limits, but automated authenticated limit
  discovery/negotiation is not wired yet. Historical response bounds/profile limits
  remain compatible rather than silently narrowing all runtimes.
- Exact wire prices survive as price.amountDecimal and supplier retrieval times as
  source.supplierRetrievedAt. Legacy numeric display/comparison fields stay compatible;
  end-to-end exact comparison/rendering is not claimed solved by these additive fields.
- Strict canonical capability helper maps lookup/verified_orders aliases, defaults
  missing optional features false and rejects contradictory/nonboolean declarations.
  Automatic observed-capability routing integration is still A04 work.
- Machine-readable decisions, profile dispositions and ADR 0001 document ID syntax,
  decimal-profile limits, status compatibility and negotiated-extension boundaries.

## Verified

368 full-application tests passed, zero failures/skips, on Windows / Node 24.14.1.
Seven focused A03 tests include eight actual PHP 8.4.27 identity assertions, sender
pre-HTTP rejection, native continuity, exact text/timestamp retention and capability
conflict checks. PHP Kernel and both wrappers pass syntax checks. Reviewed source
inventory now covers 19 approved files and passes its hash verification.

No supplier records or live credentials were used. Node/WordPress runtime packages
were not modified, so no new public connector release/version is claimed. PHP remains
an unreleased foundation with unfinished installer/lifecycle. Linux/macOS hosted
runners were not executed. No supplier activation or live billing was enabled.

## Next gate

A03 is complete as the compatible policy/interface decision and targeted correction
batch. A04 must execute common fixtures across WordPress/PHP, wire authenticated
capability and limit observations, and demonstrate required protocol compatibility.
V28 cancellation of uncooperative tasks and exact numeric consumer migration remain
open tracked work, not erased by this checkpoint.

Relevant project files: backend/src/connections/universal-policy.mjs,
backend/src/connections/extended-drivers.mjs, supplier-connectors/php/src/,
contracts/universal-v2/a03-decisions.json, docs/architecture/decisions/0001-universal-v2-compatible-baseline.md.
