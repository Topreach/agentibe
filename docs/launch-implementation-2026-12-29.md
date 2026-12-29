# Launch implementation and remaining acceptance

Latest transfer review: [pre-Ubuntu security review](pre-ubuntu-security-review-2026-12-29.md) records dependency patches, complete PostgreSQL/browser verification, credential-free packaging and the remaining tracked-key/host acceptance blockers.

Latest search architecture: [broad search and shortlist](broad-search-shortlist-2026-12-29.md) supersedes the earlier twelve-source cap with up to 100 eligible connections and at most twelve presented offers. It records concurrency, deadlines, ranking and PostgreSQL verification.

Latest buyer acceptance: [request interpretation and live-model tests](buyer-request-acceptance-2026-12-29.md) records twelve passing real-model cases, seller-count clarification, evidence grounding, long-query handling and remaining directory/provider/coverage launch gates.

Latest update: [supplier classification and buyer matching](supplier-matching-implementation-2026-12-29.md) records the implemented capability profiles, reviewed buyer requirements, evidence-based comparisons, passing PostgreSQL regressions and selective one-million-supplier benchmark. This supersedes the earlier execution-approval blocker. Production deployment, real supplier acceptance and other launch gates remain outstanding.

Subsequent dashboard/email review: [Admin, supplier dashboard and Spaceship setup](dashboard-email-review-2026-12-29.md). Supplier verification is now visible on the overview, dashboard contrast and warning colours are corrected, 87 web checks pass and 698 application tests pass. SMTP activation and real inbox delivery remain host acceptance work.

Latest review: [final application launch review](final-launch-review-2026-12-29.md). It supersedes earlier aggregate test counts and records the whole-application review, additional buyer/apps contrast fixes and 75 passing web acceptance checks.

Date: 29 December 2026. Starting revision: `14a969a`. The changes below are in the local workspace; no commit, push, Ubuntu deployment, signing-key provisioning or store submission was performed.

## Implemented

| Area | Change |
|---|---|
| Homepage | Removed the duplicated generated journey diagram/flow strip; kept one visible keyboard-accessible buyer/supplier overview; put the editable sample behind a native details disclosure; merged duplicate commission FAQs; removed the unsolicited homepage install overlay; aligned Seller Bot naming |
| Homepage correctness | Removed literal `null` inserted by appending a nonexistent action node; repaired enhanced definition-list structure; corrected measured small-text contrast; ensured only the selected role/platform is visible |
| Browser acceptance | Added desktop/phone homepage accessibility, keyboard, sample-handoff, no-automatic-search, platform-selector and public-route checks; added these to mobile CI with required root dependencies |
| Extensions | Replaced the Python-dependent npm packaging command with a deterministic Node ZIP builder; rebuilt Buyer/Seller Chrome/Edge and Firefox packages; added ZIP payload, path and CRC checks plus hosted artifact packaging |
| Android | Rebuilt/synchronized both apps; compiled debug APKs and ran lint; verified packaged native runtime against generated source and copied separate APKs/checksums into ignored local release artifacts |
| Mobile builds | Native bundling now succeeds before generated role assets are replaced, so a bundle failure does not delete the previously working role build |
| iOS | Aligned project version/build with Android (0.1.4 / 5); added validated role/version/signing configuration, unsigned device archive and signed IPA export tooling; CI now also archives Release device builds and retains unsigned artifacts |
| Backup operations | Added a shared-runtime PostgreSQL backup script and daily systemd templates, with private key/config/provider-file copies, matching live/saved environment checks, completion markers and streaming file hashes; added an Ubuntu install/restore/off-server runbook |
| Backend hygiene | Removed a duplicate overridden `opsAlert` method while retaining the previously effective implementation |
| Source baseline | Reviewed the 21 pre-existing source mismatches and current edits; refreshed hashes and package snapshots; added the two new production/package scripts to the approved allowlist and inventory |

## Verification

| Check | Result |
|---|---|
| Root full application regression | 696 total: 692 passed, 0 failed, 4 PHP-dependent skips; final `work/launch-regression-verified.log` |
| Supplier contracts | 18 passed, 0 failed, 2 PHP-dependent skips; these overlap root-suite skips |
| Source inventory | 146 approved files match |
| Mobile unit/build-policy suite | 14 passed, 0 failed/skipped |
| Desktop/phone homepage browser acceptance | 6 passed |
| Packaged mobile accessibility/browser suite | 15 passed, 7 intentional other-role skips, 0 failures |
| Buyer Android | `:app:assembleDebug :app:lintDebug` passed |
| Seller Android | `:app:assembleDebug :app:lintDebug` passed |
| Android lint | 0 errors; dependency-update warnings for Gradle/coordinatorlayout; Gradle deprecation warning remains |
| Dependency advisories | Root production dependencies: zero reported vulnerabilities; mobile full tree: zero reported vulnerabilities at review time |
| ZIP interoperability | Windows `tar` listed generated extension entries; unit check uses a standard CRC vector; Ubuntu CI adds independent `unzip -t` |
| Workflow configuration | Updated YAML parsed locally; hosted execution not observed |
| Physical Android | No device connected when checked; no installation or device acceptance claimed |
| iOS | Policy tests/syntax checks passed; no macOS/Xcode compile, signing, IPA export or physical iPhone acceptance observed |
| PostgreSQL/new backup automation | Not executed locally: no isolated test PostgreSQL/Ubuntu systemd host connected. The manually created production backup was separately restored by the user, as documented in the operations guide |

The earlier mobile build attempt failed inside the restricted Windows sandbox. It was then rerun successfully with approved filesystem access. Buyer browser failures caused by the incomplete generated build were resolved after rebuilding. The final browser checks pass. Debug APKs are engineering test packages, not Play-ready signed releases.

## Local review artifacts

- `work/homepage-desktop-final.png` and `work/homepage-phone-final.png`.
- `work/release-candidates/agentibe-buyer-0.1.4-debug.apk`.
- `work/release-candidates/agentibe-seller-0.1.4-debug.apk`.
- `work/release-candidates/android-verification.json` (SHA-256 digests and source-match evidence).
- Browser logs: `work/launch-web-acceptance-final3.log` and `work/launch-mobile-accessibility-final2.log`.
- Build logs: `work/launch-android-buyer.log` and `work/launch-android-seller.log`.

All `work/` artifacts remain ignored by Git. Extension download ZIPs are the existing tracked public deliverables and contain no server configuration or credentials.

## Source baseline review

The earlier inventory source snapshot was committed at `56d2e8c`. The 21 changed source paths between that baseline and starting `14a969a` cover schema version 4, supplier-scoped merchant event visibility, operations alerts, supplier email defaults, launch-copy/privacy/history/country/PWA refinements and the WordPress cookie wrapper used by conformance tests. They were reviewed as existing committed changes rather than reverted or treated as newly implemented here. This does not prove provider acceptance or certify supplier consent/transaction correctness.

Current homepage changes preserve the sample disclaimer and explicit buyer approval. ZIP rebuilding changes packaging rather than browser permissions or runtime behaviour. Shared wire compatibility decisions and the draft contract status remain unchanged. The retained effective operations-alert method is unchanged. New shared backup operations remain host-tested acceptance work; refreshed hashes do not mark them production-tested.

## Remaining launch gates, in order

1. **GitHub verification:** connect GitHub (repository `Topreach/agentibe`) or sign in with the existing GitHub CLI. It was not authenticated during this review. Publish a reviewed candidate through the normal branch/PR workflow, then observe hosted root/PHP/contracts, PostgreSQL/failover, mobile, iOS archive and extension-package results for that exact commit. Do not infer success from defined YAML.
2. **Ubuntu acceptance:** deploy the reviewed candidate to a separate staging release before switching production; verify both service paths, schema/readiness, proxy/cookies, logs, provider configuration and rollback boundary. Production currently remains on the earlier release. Follow [shared backup operations](shared-backup-operations.md) to install/test the new timer, restore an automatically generated set, establish encrypted off-server copying and prove failure/stale-backup alert delivery.
3. **Real supply:** production observations showed zero supplier connections. Onboard a consenting ecommerce supplier and a service supplier if both are promised at launch. Verify known offers, prices/currencies/freshness, no-match results, failures, images, enquiries/replies and the complete buyer journey.
4. **Identity/email/AI:** complete real signup, verification, password recovery, account isolation, admin MFA/roles, AI fallback and grounded-answer acceptance. Credential presence alone does not prove provider access or delivered email.
5. **Commercial acceptance:** if commission collection is enabled, verify sandbox attribution, independently confirmed orders, duplicate reports, partial/full refunds, uncertain provider outcomes and reconciliation. No real order or collection was created in this work.
6. **iOS compliance/signing/devices:** resolve the Google/Apple-equivalent-login and account-deletion product flows; observe Xcode builds, configure protected signing, install through TestFlight and test on physical devices. See [iOS release configuration](ios-release-configuration.md) and its primary-source links.
7. **Android release/devices:** provide protected upload signing settings to the existing manual Android release workflow; test physical-device login, cookies, permissions, photo flow, notifications if offered, offline/keyboard/accessibility and checkout/return. Upload only the verified signed AAB to Play's test track before production review.
8. **Browser stores:** connect publisher accounts, complete privacy/permission/listing disclosures, sign/publish through the applicable stores, and verify actual installed-store buyer handoff and seller pairing/notification/revocation against staging and production.
9. **Capacity/operations:** run the intended authenticated workload, supplier/AI/worker failures, queue recovery and alert drills. Decide initial traffic limits, support ownership, recovery targets and actual retention/storage capacity.

No release approval flag was changed. A useful public launch is blocked by absent live supply and incomplete real-world acceptance even when local automated checks are green. No claim of perfect operation or store approval is made.

Owner follow-up: Android and iPhone are available and GitHub Xcode is reported configured. ResultScale AI was supplied for both services and products. Its public rendered catalogue/services were inspected and a [supplier-specific acceptance worksheet](resultscaleai-launch-acceptance.md) records actual observed candidates, missing commercial fields and the Next.js mapping requirement. This is read-only preparation, not a published supplier connection or real device acceptance.

## Homepage/install follow-up requested by owner

The owner chose to keep the interactive demo visible by default. The Buyer–Agentibe–Supplier strip is restored within that single demo, with a more compact form/preview layout and corrected measured contrast. The disclosure remains available to collapse the longer example. This supersedes the earlier collapsed-default description above.

The install invitation is restored with engagement-based timing: the homepage waits until scrolling beyond the hero, and Buyer pages wait for interaction outside editable fields. Loading the page never shows the card immediately. “Not now” suppresses automatic prompts for seven days, including same-page suppression when storage is unavailable. Detected installed-app mode and the `appinstalled` event suppress the invitation; the explicit Apps & extensions install entry remains available after ordinary dismissal and becomes disabled when installation is detected. Native installation still requires an explicit button click and browser support; fallback instructions cover Safari and browser-menu installation.

Focused follow-up verification: nine install/HTTP/role-surface tests and all eight desktop/phone browser cases passed. The browser suite covers demo accessibility, edited-brief handoff, delayed prompting, dismissal persistence, explicit installation and detected-installed state. Its final results are in `work/install-demo-browser-verified.log`. The demo text opacity fade was removed to keep incoming tab text at full readable contrast. Source inventory now covers 150 approved files, including the install script/styles and apps page/styles. New review screenshots are `work/homepage-demo-desktop.png` and `work/homepage-demo-phone.png`. No Ubuntu or store deployment was performed.

## Actual Buyer Bot representation — subsequent correction

The owner identified that the separate sample form and simulated workspace did not represent the actual Buyer Bot. That implementation is now removed from the homepage, including its fictional comparison panels and automatic walkthrough. This supersedes the preceding sample-form and expanded-demo descriptions.

The homepage now shows desktop/phone screenshots captured from the real anonymous `/buy` route, with links that open that same application. Goods/service examples fill the actual conversation composer as an editable draft; they do not auto-send messages, run supplier searches or manufacture offers. The visible screenshot is explicitly labelled as a preview, not an embedded live application.

`npm run preview:buyer:capture` reproduces the capture using the existing buyer HTML, styles, scripts, images and routing. It blocks external/non-GET browser requests and records fingerprints of the linked application files and template images. The source check fails after those inputs change until the preview is regenerated. No signed-in account or private conversation appears in the captures.

Browser acceptance now operates on the actual `/buy` application: inspiration cards and templates, message composer, rendered conversation, organised-brief review, blocked search before confirmation, one approved search, and the manual-review/retry path during AI unavailability. Only AI/search response boundaries are deterministic test doubles, and the conversation fixture is checked through the real conversation-result validator. These are real-interface browser checks, not live-provider/supplier acceptance. The desktop/phone platform windows also use actual web-interface captures and are labelled as web screens, without pretending to be native-app or extension screens. `work/real-buyer-browser-verified.log` records the final browser results; `work/real-buyer-regression-verified.log` records 694 passing tests, 0 failures and 4 PHP-dependent skips in the subsequent full regression.

Review images: `work/homepage-real-buyer-desktop.png`, `work/homepage-real-buyer-phone.png`; actual public captures: `public/buyer-workspace-preview-desktop.png` and `public/buyer-workspace-preview-phone.png`. The dedicated install timing/dismissal behaviour remains in place. No Ubuntu/store deployment or real supplier/AI call was performed for this correction.

## Whole-homepage mission review

The homepage mission, buyer/supplier journeys, availability, direct supplier checkout, commission, freshness and local history copy have been reviewed and corrected. Duplicate supplier forms and unconfigured social placeholders were removed; navigation and homepage alias metadata were fixed. Expanded FAQs and the language dialog now pass automated contrast checks. See [homepage mission review](homepage-mission-review-2026-12-29.md). All 36 browser checks passed across desktop, phone and 320px widths; the root suite passed 695 tests with four skips and no failures. Source inventory matches 152 files. Changes remain local and are not deployed to Ubuntu.
