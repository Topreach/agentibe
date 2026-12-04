# Agentibe Buyer Bot and Seller Bot mobile implementation

Status: native projects implemented; validation status below. This is not an app-store release or a multi-server migration.

## Applications

| App | Android application ID / iOS bundle ID | Starting screen |
| --- | --- | --- |
| Agentibe Buyer Bot | `com.agentibe.buyer` | Buyer conversation, guest access and own account |
| Agentibe Seller Bot | `com.agentibe.seller` | Business onboarding, own supplier workspace after sign-in |

Each has a separate installed identity, sandbox, cookies, notifications and native project. Admin pages are excluded. The shared backend still enforces account ownership. Google is buyer-only. Buyers continue to pay on the supplier website.

## Implemented behaviour

- Capacitor 9 Android and iOS projects, using local packaged interface assets. There is no production `server.url` that loads remote JavaScript into a privileged WebView.
- Existing buyer request, comparison, offer-specific questions, enquiries, purchases and review screens. Buyer support has a dedicated mobile dialog, including case creation and replies.
- Existing seller onboarding and authenticated dashboard; website-specific connections, enquiries, fulfilment, commission and business-growth screens reuse the web implementation.
- A strict mobile API allowlist isolates Buyer/Seller routes and blocks admin routes and arbitrary remote requests. The backend's authorization remains authoritative.
- Native HTTP bridge uses the HTTPS backend, platform cookie handling and the existing HttpOnly session cookies. No OpenAI, supplier, Firebase-server or APNs private keys are shipped to the phone. App code strips cookie headers before returning responses to shared UI code. This is a native cookie store, not a claim of hardware-backed session-key storage.
- Email/password sign-in uses existing account validation. Google uses system-browser sign-in and explicit device approval; never an embedded Google login form. App retains a separate high-entropy exchange secret only in memory. Approval link carries no password/session token. Requests expire after five minutes, exchange once, enforce roles, and require the approving session still to be active. Cancellation, expiry and wrong-secret cases fail closed.
- Camera/gallery selection is explicit; pictures are bounded to 1600 pixels/2 MB and enter the existing buyer image-review flow. Photos are not submitted automatically.
- Authenticated supplier images are fetched through the native bridge and displayed as local blob URLs. Checkout, source, quotation and video links open in the system browser, outside the privileged app.
- Android back-button handling, safe-area spacing, offline notice and explicit retry through existing UI. No offline purchase or automatic replay of buyer approvals.
- Opt-in native alerts use FCM on Android and APNs on iOS. Token storage is AES-256-GCM encrypted with the dashboard vault key. Durable event deduplication, session checks, bounded retries, invalid-token retirement and restore-time revocation are implemented. Alerts contain generic account activity, never buyer chat text, addresses or order details.
- Phone notifications are disabled by default. No provider has been activated or contacted in testing. Existing browser Web Push remains separate.

## Build

Use Node.js 24+. From `mobile`, run `npm ci`, then `npm run build`.

The default API origin is `https://agentibe.com`. For a controlled staging build set `AGENTIBE_MOBILE_ORIGIN` to its exact HTTPS origin before building. HTTP and paths/credentials in the origin are rejected. A phone cannot reach a developer's loopback server without an HTTPS tunnel or reachable staging origin.

Run `node scripts/native.mjs sync buyer android` and `node scripts/native.mjs sync seller android`. On macOS use `ios` instead of `android`. The generated projects are committed; synchronization updates their bundled web assets and plugin paths.

Android: JDK 21, Android SDK platform 37 and the Gradle wrapper supplied with Capacitor 9. Open each `android` directory in Android Studio, or run its `gradlew :app:assembleDebug`. Store release signing stays outside Git. iOS: macOS with Xcode 27 or newer; select your Apple team and signing profile, then archive each `ios/App/App.xcodeproj` separately. Debug APNs entitlement is development; release is production.

Do not publish debug-signed APKs or claim development builds are store releases. Run `npm test` in `mobile` after rebuilding assets, and the root application regression suite.

## Later configuration

1. Deploy this backend version with `AGENTIBE_PUBLIC_ORIGIN=https://agentibe.com`, HTTPS and existing account/provider configuration.
2. Register both Android IDs in Firebase and place their distinct `google-services.json` files in their respective `android/app` directories (ignored by Git). Configure the corresponding server-only `AGENTIBE_FCM_BUYER_CREDENTIAL_FILE` and `AGENTIBE_FCM_SELLER_CREDENTIAL_FILE`. Grant only required messaging permissions.
3. Configure Apple developer IDs, push capability and provisioning profiles. Set server-only APNs key file, key ID, team ID and explicit sandbox/production environment. Current APNs topics follow the IDs in the table. Bundle-ID changes require corresponding provider-topic changes.
4. Enable `AGENTIBE_NATIVE_PUSH_ENABLED=true` only after real-device permission, foreground/background, logout and expiry tests pass. Keep private provider files outside the repository and app bundles. Back them up in your secure credential process.
5. Configure app signing, store listings, privacy/support URLs, final 1024-pixel iOS store artwork, store data disclosures and reviewer access. No fake store links are added to the public website.

## Release gates and limits

Automated tests prove simulated contracts, not delivery by Apple/Google or installation on physical phones. Android/iOS device tests must cover cold start, browser approval, native-cookie persistence, account switching, photo selection, API failures, offline recovery, external checkout/return, supplier response and verified-order review eligibility. Test accessibility, keyboard overlap, language/RTL and reduced motion on actual devices. Verify iOS account-sign-in and deletion requirements against the chosen distribution model before submission; an in-app deletion/retention workflow remains a release gap.

Native sign-in currently retains the existing eight-hour account-session policy. It does not silently issue a permanent token; notifications tied to an expired/revoked session stop. Longer-lived rotating device sessions require separate design/implementation. Keyboard dictation is available according to the device; the existing browser SpeechRecognition feature is not claimed as a native speech implementation.

The first release does not implement desktop companions, app-store publishing, verified universal links, or multi-server PostgreSQL/shared-session migration. Installer generation is separate from live-device/store approval. Do not mark these as configuration-only or complete without evidence.

## Sources

- https://capacitorjs.com/docs/config
- https://capacitorjs.com/docs/apis/http
- https://capacitorjs.com/docs/apis/browser
- https://capacitorjs.com/docs/apis/camera
- https://capacitorjs.com/docs/apis/push-notifications
- https://firebase.google.com/docs/cloud-messaging/send/v1-api
- https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns

## Validation record

Executed on 4 December 2026:

| Check | Result |
| --- | --- |
| Application regression | 561 passed |
| Supplier connector contract suite | 20 passed; 22 approved source inventory files match |
| Mobile asset and transport suite | 5 passed |
| Packaged DOM checks | Buyer request, Buyer sign-in, Seller onboarding and Seller sign-in passed; not visual/device inspection |
| Final Android Buyer debug build | Passed; `:app:assembleDebug`, 19 seconds with cached prerequisites |
| Final Android Seller debug build | Passed; `:app:assembleDebug`, 16 seconds with cached prerequisites |
| APK verification | Both signatures, distinct IDs, version 0.1.0, SDK 26 minimum, and packaged source equality verified |
| Dependency audit | Root production dependencies and mobile dependency tree: no known vulnerabilities reported |
| iOS | Projects generated/synchronized and XML parsed; not compiled on this Windows host |
| Provider and device validation | Mocked APNs/queue tests only; no real phone, emulator, Firebase/APNs delivery, Google login or supplier checkout was exercised |
| Deployment | No Ubuntu or app-store deployment performed |

The first broad Gradle build was intentionally stopped after it also selected unused library archives. The final focused app builds above succeeded. Android prerequisites were installed locally; subsequent app builds reused that cache. The instrumentation isolation tests and remote CI workflow are added, but have not been executed on a device/CI runner in this local validation.

Debug review APKs and SHA-256 checksums were saved as local delivery artifacts. They require this backend release to be deployed before the new browser-approval and phone-alert endpoints can work. No production signing keys or live provider credentials were added.

## Upgrade order

Deploy additive backend endpoints before distributing the corresponding mobile client. Keep older released client contracts working during rollouts; do not remove mobile sign-in endpoints when rolling back a web UI change. Mobile updates are rebuilt and distributed through the stores, rather than loading arbitrary remote JavaScript. The build-tool `tar` override selects the security-patched 8.0.2 release; both native platform templates were successfully extracted with it.

The existing opt-in morning check-in is retained while the Buyer app is open. This is not a scheduled background morning push service. Guest search history is claimed into the buyer account during a successful native browser exchange.


## Physical Android follow-up — version 0.1.1

Both debug apps were installed and updated in place on the connected Samsung SM-A176B (Android 17), preserving app data. This supersedes the earlier no-device validation limitation for the checks listed below only.

Device testing found and corrected system-bar overlap/contrast, the redundant mobile label, keyboard navigation hiding and Back handling, and the bottom navigation sign-in action. Email sign-in opens inside the app; browser approval remains available for supported buyer authentication. Native WebView speech recognition is disabled because it is not a working native speech integration; keyboard dictation remains the fallback.

Verified on the device: separate role screens, public images, native HTTPS runtime response, synthetic image attachment preview without gallery access or upload, clearing the synthetic request, admin-route rejection, insecure external-link rejection, and guest notification gating without requesting OS permission. With the keyboard open the composer remained visible; Back dismissed the keyboard and restored navigation while keeping Buyer Bot foregrounded. Individual activity launches were approximately 1–3 seconds; these are not end-to-end response benchmarks.

Final local validation: 562 application tests, 5 mobile tests and 4 packaged screen checks passed. Both Android builds succeeded. Both version 0.1.1/build 2 APK signatures, application IDs, minimum SDK and bundled source equality verified. iOS remains uncompiled on this Windows host.

Outstanding real-server checks: the deployed server returned 404 for mobile-access and native-push endpoints, Google availability was false, and a synthetic buyer request returned “OpenAI credentials are not configured.” The existing local credential is present but was not exposed or copied to the server. Therefore live AI answers, Google approval and push delivery are not validated. Authenticated supplier dashboard testing requires the owner to sign in on the phone; no real account password was requested in chat. Real checkout, camera capture, notification delivery and store release remain untested. No production deployment or payment was performed.
