# iOS archive and App Store release

Buyer and Seller remain separate native apps: `com.agentibe.buyer` and `com.agentibe.seller`. Their project metadata now matches mobile version 0.1.4 / build 5. Use a higher build number than any previous App Store Connect upload.

## Engineering checks

From `mobile` on macOS with a compatible Xcode:

```text
npm ci --ignore-scripts
npm run build
npm test
node scripts/native.mjs sync buyer ios
npm run ios:release -- buyer --unsigned
```

Repeat for Seller. The unsigned mode creates a Release device archive, checks its bundle ID/version/build and writes `release-verification.json`. It does not produce a store-installable IPA. The iOS CI matrix now builds both simulator apps and unsigned Release device archives and retains the latter as seven-day artifacts. These workflow changes are defined but have not been observed executing on hosted macOS in this review.

## Signed export

On a Mac with the correct Apple Distribution signing identity and provisioning configuration installed, use:

- `AGENTIBE_IOS_TEAM_ID`: the ten-character Apple team ID.
- `AGENTIBE_IOS_EXPORT_OPTIONS`: an absolute external path to the reviewed `ExportOptions.plist` obtained from an Xcode export.
- `AGENTIBE_IOS_VERSION_NAME`: defaults to 0.1.4.
- `AGENTIBE_IOS_BUILD_NUMBER`: defaults to 5; choose an unused higher build when required.

The export options must specify `method=app-store-connect`, `destination=export` and the matching `teamID`. Xcode's installed `xcodebuild -help` describes the export options for that Xcode release. Configure profiles/certificates through Xcode or your protected CI signing environment; do not put private signing material in the repository or public Ubuntu server.

```text
npm run ios:release -- buyer
```

The script checks the archived identity, invokes code-signature verification, exports one IPA, verifies the exported app signature and identity, and records a SHA-256 digest. It deliberately does not upload the app, register devices, enable provider services or assert store approval. No macOS signing/export execution is claimed from the Windows workspace. Apple describes the distinction between export and upload in its [Xcode distribution guidance](https://developer.apple.com/videos/play/wwdc2021/10204/).

## Submission gates still open

1. Observe successful simulator and device archive builds for both roles on hosted macOS, then signed export/TestFlight installation.
2. Resolve the buyer login design: the current app exposes Google browser approval. Apple's [App Review Guidelines, section 4.8](https://developer.apple.com/app-store/review/guidelines/) require an equivalent qualifying privacy-preserving login option for covered third-party sign-in flows, subject to listed exceptions. Do not assume the existing email form qualifies. Implement and verify the selected compliant login flow before submission.
3. Complete the account-deletion product flow. The existing native Help screen opens an authenticated support request and explicitly states that deletion is pending. Apple's [account-deletion guidance](https://developer.apple.com/go/?id=ar-ad-support) requires an accessible deletion flow and restricts unnecessary support/contact hurdles. A support case is not evidence of completed account/data deletion. Resolve retention, identity verification and completion evidence before submission.
4. Configure push capability, Apple profiles and provider topics for each bundle ID; verify physical-device foreground/background, logout and revocation behaviour if push is included.
5. Verify camera/photo permission, device cookies, keyboard/large text/VoiceOver, offline recovery, external checkout/return and real account/supplier journeys on iPhone and iPad targets.
6. Complete App Store Connect metadata, actual screenshots, privacy/data disclosures, age rating, support/privacy/deletion URLs and working reviewer accounts. Store review remains an external decision.
