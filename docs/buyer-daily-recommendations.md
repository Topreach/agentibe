# Buyer daily and weekly recommendations

Implemented 7 December 2026. This feature does not collect buyer payments or change supplier commission.

## Buyer experience

Open **Daily recommendations** in the Buyer Bot requests/history menu. Recommendation alerts are off by default. Buyers explicitly choose one to three interests, categories, local area or foreign supplier country, optional maximum listed price/currency, timezone and preferred time. Daily and weekly frequencies are available. The optional favourite-suppliers filter is separate from saving a favourite. Chat history is not automatically enrolled or mined.

A digest contains up to five goods/services options from authorised supplier connections. The latest digest is private to the signed-in buyer. It shows supplier name, source price and price basis, and the limits of availability/delivery evidence. Digests older than 24 hours are labelled. **Check current offers** performs a fresh supplier-only search using the saved request before presenting actionable offers. Existing enquiry, handoff and supplier-site checkout confirmation remain required.

Buyers can dismiss individual items or pause recommendations across devices. Neither action disables order/enquiry alerts. Saving preferences displays immediate confirmation. Device push permission is a separate action; an enabled digest does not claim that the operating system has granted notifications.

## Relevance and fair exposure

The scheduler uses buyer-entered interests, category/location routing and live connector results. It does not call OpenAI to invent listings. Maximum-price filters require a matching currency and a concrete listed amount; unknown, ranged and starting prices do not qualify for a hard price ceiling. Listed amounts are not guaranteed total costs.

Known out-of-stock items and evidence older than 24 hours are excluded. Unknown availability and incomplete delivery/tax terms stay visible as unconfirmed. Selection balances interests and supplier diversity using the existing source comparisons; commission and paid placement do not affect ranking. No superiority in quality is invented.

Items shown within 14 days and dismissed items are excluded. The most recent 100 reported purchase records are checked by title to reduce repeat suggestions; older purchases and variant equivalence are not comprehensively established. Ordinary new requests remain available for intentional repeat purchases. Favourite-only suggestions rotate through saved suppliers; they do not silently search other businesses.

## Scheduling and duplicate prevention

- IANA timezone and wall-clock delivery time are stored per buyer; daylight-saving transitions and non-hour offsets are handled without a fixed UTC offset assumption.
- Indexed due-date selection claims a bounded batch, not every buyer or every supplier. Each buyer has at most three interest queries with at most four supplier connections per query; favourite-only mode selects one saved supplier per interest.
- SQLite uses short atomic claims. PostgreSQL uses row locks and `SKIP LOCKED`; workers on separate servers cannot claim the same buyer/day digest.
- A unique buyer/local-day receipt prevents duplicate digest generation. Weekly delivery schedules the next weekly slot; a minimum interval also prevents timezone/preference changes from causing rapid repeats.
- A separate atomic account receipt is persisted before dispatch. Only one currently authorised device is selected: native phone first, otherwise a web subscription. This does not fan out to every phone/browser.
- An uncertain provider outcome is recorded and is not retried or redirected to another channel that day. Provider acceptance is not proof of device display; strict exactly-once network delivery cannot be guaranteed.
- Pause/revision changes are checked during preparation and immediately before dispatch. A provider request already in flight cannot be recalled.
- No useful matches means no notification. Empty, failed and interrupted runs do not fabricate offers or trigger catch-up spam.

## Device permission and privacy

Generic recommendation alerts can continue for up to 30 days after a device was enabled, independently of the eight-hour interactive login session. Opening the digest still requires buyer authentication. Explicit logout revokes that device session's reminder permission. Signing out of an identifiable buyer session also pauses recommendation alerts across devices, preserving the entered interests; this prevents older device registrations from continuing after a later login/logout cycle. Account security resets reject older device registrations, and unsubscribing/removing a device is checked again immediately before dispatch. Re-enable the device after permission expires. Push payloads contain no interest list, budget, location, email, private message or product details.

Recent ready digests are retained for seven days and ordinary shown-item suppression for 30 days. Dismissal records remain until account deletion. Recommendation settings, digest and suppression records cascade on actual account deletion; a support deletion request alone does not erase them. The privacy draft now describes these uses.

## Runtime and configuration

The existing single-server Agentibe process runs a small recommendation batch at startup and once per minute. No new provider or AI credential is needed for in-app digests. Real, authorised suppliers must be published and match the saved interests. There is no public **send now** endpoint and no production sample data is inserted.

Use the existing VAPID configuration and web permission for browser/PWA alerts, or the existing role-specific FCM/APNs configuration and native permission for phone alerts. Existing provider enablement gates remain in force. With no eligible enabled device, the digest remains in the app and no push is sent.

For a dedicated worker:

```sh
npm run recommendations:worker
# One bounded operational batch:
npm run recommendations:worker -- --once
```

For shared PostgreSQL, prepare reviewed schema version **3** with `npm run shared:schema` before starting the new application/worker. The dedicated worker uses `AGENTIBE_SHARED_DATABASE_URL`, `AGENTIBE_SHARED_CREDENTIAL_KEYRING_FILE`, `AGENTIBE_SHARED_PUSH_KEYRING_FILE` and `AGENTIBE_PUBLIC_ORIGIN`, with verified TLS for a remote database. Reuse the deployed key rings; do not generate replacement encryption keys for an existing database. Shared mode currently delivers through its existing shared Web Push transport. Native shared-device delivery is a separate pre-existing integration boundary and is not silently replaced by local storage.

A deployment with an existing custom shared registry/attribution verifier should run `services.recommendations.runBatch()` through that same configured composition. The standalone composition refuses to bypass connection verification; suppliers that cannot pass its configured checks are not recommended.

Run multiple shared workers for greater throughput and measure supplier limits/latency before increasing volume. The implementation bounds work but this feature has not been load-tested at millions of opted-in buyers.

Native source bundles include the feature and notification deep link. Installed native applications require a rebuilt APK/app release, and the live website requires the normal server update. No app store release, Ubuntu deployment or real push-provider delivery is performed by the development tests.

Offline SQLite-to-PostgreSQL account import preserves entered interests in a paused state. Notification devices and active reminder consent are not imported; buyers must opt in and enable their devices again after cutover.

## Verification checkpoint

Application regressions, mobile unit/security checks, browser accessibility flows and real PostgreSQL integration checks cover this implementation. Tests include explicit consent, account isolation, daily/weekly and DST timing, provider uncertainty, one target across devices, paused in-flight work, duplicate workers, dismissal/purchase suppression, large-result bounds, offline migration, logout and account security resets. Provider sends use test doubles; actual provider acceptance/device display and production supplier coverage still require configured live acceptance tests.

Final verification: 636 application tests, 12 mobile unit/security tests, 15 browser/accessibility tests (7 intentional opposite-role skips) and 17 real PostgreSQL integration tests passed. Source inventory: 115 approved files.
