# ADR 0001: universal v2 compatible baseline

21 November 2026. Accepted engineering compatibility baseline for A03; not stable v2.

## Decisions

- Keep `2.0-draft` and the existing route families. The canonical read identity is
  X-Agentibe-Connection-Id. PHP also accepts its old X-Agentibe-Site-Id. If both are
  present they must agree and match the configured website. No preference/fallback
  may rescue a conflicting identity.
- Portable new IDs use the existing WP/PHP 80-character syntax. Existing Node IDs
  are not invalidated; cross-family changes must pass the relevant profile.
- The universal sender uses at most 200 JavaScript UTF-16 code units, 30 constraints,
  100-character names, 10 requested results and 16000 serialized UTF8 bytes. Requests
  that cannot fit fail before HTTP; hard constraints are not silently discarded.
  Native platform query limits remain unchanged. Historical receiver limits remain
  documented separately; a stricter sender does not claim all runtimes were changed.
- The request builder can clamp verified smaller result/byte limits, but automatic
  authenticated manifest negotiation is not yet wired. Do not trust arbitrary manifest
  values or claim smaller remote limits are automatically discovered.
- Keep wire money as decimal strings and null quotations. Portable legacy Node supports
  up to four fractional places; PHP's six-place profile is retained. Do not silently
  round additional precision. Preserve the exact wire string as price.amountDecimal
  beside legacy numeric price.amount. Complete renderer/comparison migration separately;
  this addition does not make binary floating-point exact. Commission accounting remains
  its independently verified integer/minor-unit system.
- Preserve supplier retrieved_at as source.supplierRetrievedAt. Existing receive-time
  source.retrievedAt and observedAt retain compatibility. No snapshot gets a new
  observation time merely because Agentibe received it now.
- Normalize lookup/verified_orders aliases into offer_lookup/verified_order_events
  using strict booleans; missing optional values mean false, conflicts fail. This is
  a helper for A04, not yet a change to automatic source dispatch.
- Preserve family-specific error statuses and existing safe error JSON. New structured
  envelope/key-ID/availability features require negotiated compatibility, not a rename.

## Consequences and validation

PHP identity drift is fixed in the foundation; the public PHP installer is still
unfinished. Node runtime packages and WordPress plugins are unchanged by this stage,
so no new runtime tarball is claimed. Backend source and private PHP foundation hashes
change deliberately and must refresh the reviewed source inventory.

Tests cover sender boundary/byte checks, native query continuity, exact string/timestamp
retention, alias conflicts, and actual PHP canonical/legacy/both/conflicting/wrong/missing
identities. Full language conformance, verified capability dispatch, live limit negotiation,
exact comparative prices and V28 cancellation remain explicit follow-up work.

Machine-readable decisions: contracts/universal-v2/a03-decisions.json. No supplier
record, fee policy, activation, authentication method or live billing was changed.
