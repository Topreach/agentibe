# Final application launch review

Date: 29 December 2026. Reviewed candidate: local workspace based on `14a969a`, including uncommitted launch work. This is not a review of an immutable deployed release.

## Release decision

Ready for staging acceptance; **not cleared for unrestricted public launch or native-store submission**. Local automated checks pass, but meaningful production gates remain open. No release approval flag was changed, no service was switched and no store upload was performed.

## Review and fixes

The review covered the buyer and supplier application, identity/admin/security regression coverage, connectors and contracts, financial/backend regression coverage, public pages, homepage, web installation, extension packaging/background tests, mobile assets/builds, release workflows and shared-runtime backup configuration. It does not claim exhaustive independent security certification or live-provider acceptance.

The wider public-page survey found insufficient text contrast on the actual Buyer Bot, buyer login and Apps & extensions pages. The shared styles now provide readable secondary text on their tinted backgrounds. The homepage captures were regenerated from the updated real Buyer Bot. A new browser regression covers 13 public routes at 1440, 390 and 320 pixels, checking HTTP responses, headings, uncaught JavaScript errors, horizontal overflow and automated WCAG rules. Existing tests exercise the actual buyer conversation, confirmation before search and outage fallback with API-boundary fixtures.

## Observed checks

| Check | Result |
|---|---|
| Application regression | 699 tests; 695 passed, four PHP-dependent skips, zero failures |
| Connector contracts | 20 tests; 18 passed, two PHP-dependent skips, zero failures; overlaps root coverage |
| Web browser acceptance | 75 passed across desktop and two phone sizes |
| Native-screen browser acceptance after rebuild | 15 passed, seven intentional other-role skips |
| Mobile unit/policy tests | 14 passed |
| Native web assets | Buyer and seller rebuilt successfully and synced into Android projects |
| Android debug build and lint | Both roles passed; zero lint errors, two dependency-update warnings per role. The initial concurrent run collided in shared Capacitor outputs; buyer was rerun successfully after seller completed |
| Dependency advisories | Root production tree and mobile full tree each reported zero known vulnerabilities |
| Source inventory | 152 approved files match |
| Extension/source-preview checks | Packaging integrity, minimum role permissions, background notification deduplication/revocation and preview source fingerprints passed |
| Whitespace validation | Passed |
| PostgreSQL integration/failover | Not executed locally; no isolated PostgreSQL/Docker toolchain available |
| Hosted CI | Not observed; GitHub CLI is not authenticated |
| Public HTTPS discovery probe | Could not retrieve public documents from this environment; availability, proxy and deployed assets remain unverified |
| iOS | No macOS/Xcode build, signed export or device test observed locally |

Logs are under ignored `work/final-review-*`; they are local evidence, not published CI artifacts. Automated accessibility coverage is not full manual assistive-technology acceptance. Advisory results are a point-in-time check.

Refreshed Android debug APKs are under `work/release-candidates/`. Their SHA-256 digests and packaged `native.js`/`app.css` source-match checks are recorded in `android-verification.json`. They are engineering test packages, not signed store release candidates. Local role builds must run sequentially because Capacitor dependency build outputs are shared; CI matrix builds use isolated runners.

## Open launch gates

| Priority | Gate | Evidence required to close |
|---|---|---|
| P0 | Pin and deploy the reviewed candidate | Reviewed commit/PR, passing hosted root/PHP/contracts/PostgreSQL/failover/mobile/extension jobs; staged deployment and rollback drill; verify web and worker use that exact release |
| P0 | Supply and complete journeys | Last supplied production counts showed zero connections/orders. Onboard consenting goods and service suppliers; verify real catalogue, prices, availability, no-match/error handling, buyer enquiry, supplier reply and supplier checkout handoff |
| P0 | Recovery | The user's fresh manual PostgreSQL/config/key backup restored successfully. Install and exercise the new shared-backup timer, restore its output, verify encrypted off-server recovery and failure/stale-backup alerts. Historical legacy backup tooling does not establish shared-runtime recovery |
| P0 | Identity, email and AI | Delivered signup verification and password reset; real account isolation/admin MFA; configured model access, accuracy, latency, quotas and outage fallback on staging |
| P0 before collection | Commercial acceptance | Independent attributed order confirmation, duplicate events, partial/full refund, uncertain provider outcomes and reconciliation in a separate sandbox. Keep collection disabled until accepted |
| P0 before public launch | Operator and published policies | The published privacy/terms/deletion pages still say operator/company details, retention schedule, response commitments and contract provisions are being finalised. Owner must supply accurate approved business details and applicable policy decisions; do not invent them |
| P0 for native stores | Account deletion and iOS login | Current deletion flow submits a support case and does not complete deletion. Complete and verify the account/data lifecycle. Resolve the existing iOS third-party-login submission gate described in the iOS release guide |
| P0 per distribution channel | Signing, stores and devices | Signed Android AAB and iOS/TestFlight packages, physical Android/iPhone acceptance, installed extension pairing/revocation and store approval/disclosures. Debug builds and source tests do not close these gates |
| P1 before traffic expansion | Operations and capacity | HTTPS/cookie/proxy behaviour, delivered alerts, restart/queue recovery, database pool/disk limits, target-workload latency/errors and measured traffic limits |

The last supplied Ubuntu response was `ready`, PostgreSQL schema 4, `productionReleaseApproved:false`; the active database was identified as `agentibe_cutover`. These are historical user-supplied observations, not a fresh server inspection. Do not re-import or switch databases based on this review.

## Safe first Ubuntu evidence refresh

Run this read-only block on the existing server and return the output. It prints service metadata and readiness, not environment secrets. Do not paste environment files, keys, database URLs or journal dumps.

```bash
sudo systemctl show --no-pager --full \
  agentibe-shared-web.service agentibe-shared-worker.service \
  -p Id -p ActiveState -p SubState -p User -p WorkingDirectory \
  -p ExecStart -p NRestarts
curl --fail --silent --show-error http://127.0.0.1:4173/health/ready
printf '\n'
sudo systemctl list-timers --all --no-pager | grep -Ei 'agentibe|postgres|backup|pgbackrest|barman'
sudo find /var/backups/agentibe -maxdepth 2 -type f \
  \( -name COMPLETE -o -name INCOMPLETE -o -name database.dump \) \
  -printf '%TY-%Tm-%Td %TH:%TM %s bytes %p\n'
```

Use the [shared backup operations guide](shared-backup-operations.md), [supplier worksheet](resultscaleai-launch-acceptance.md), [iOS release guide](ios-release-configuration.md) and [implementation register](launch-implementation-2026-12-29.md) for the associated acceptance steps. This read-only block does not close the gates by itself.
