# Android release configuration

Agentibe Buyer Bot (`com.agentibe.buyer`) and Agentibe Seller Bot
(`com.agentibe.seller`) have separate Android projects. The current engineering
checkpoint is version **0.1.4**, default version code **5**. This document covers
Android; iOS compilation, signing and App Store submission remain separate.

## What is implemented

- Authored vector adaptive icons, round masks, distinct Buyer/Seller marks,
  monochrome themed layers, and matching splash artwork. The old duplicated
  bitmap launcher/splash templates are removed.
- Play artwork in `mobile/artwork`: 512x512 RGBA PNG icons, 1024x500 JPEG feature
  graphics and editable SVG sources. `npm run artwork` regenerates raster exports
  using Playwright; `AGENTIBE_BROWSER_CHANNEL=msedge` selects local Edge when needed.
- Native labelled dialogs, focus restoration and cleanup on Close/Back, scalable
  text, measured bottom-navigation clearance, 48px controls, visible focus,
  reduced-motion support, RTL layout and corrected measured contrast.
- Android WebView text zoom follows the system font scale on creation/configuration
  change. Supplier navigation exposes expanded state, supports Escape/Android Back,
  and moves focus to the selected page heading.
- Native notification controls in Seller Settings replace the omitted web-push
  controls. Buyer support includes stable request IDs for shared-backend retries.
- Help includes privacy information and an explicit, authenticated account-deletion
  **request**. It creates an existing support case; it never reports that the account
  has been deleted. `/account-deletion` supplies the external request instructions.
- Explicit cloud/device-transfer exclusions keep local account data out of backups.
- Upload-key release signing, R8 minification, resource shrinking, certificate checks,
  non-debuggable APK checks, bundle signing verification, checksums and version
  overrides. Debug/disposable keys cannot silently become production upload keys.
- A manual protected-environment GitHub workflow builds signed APK/AAB artifacts.
  It does not upload to Play or publish a release. Signing credentials are scoped
  to the signing steps, and the temporary key file is removed afterward.

## Configuration to supply

| Setting | Where / purpose |
| --- | --- |
| Upload keystore | Create and back up a private upload key outside the repository, preferably a separate key per app. Android Studio's Generate Signed Bundle/APK wizard is supported. Enrol each app in Play App Signing. |
| `AGENTIBE_UPLOAD_KEYSTORE` | Absolute path to that app's private keystore, outside the repository. |
| `AGENTIBE_UPLOAD_STORE_PASSWORD` | Keystore password, supplied through the environment, not committed files. |
| `AGENTIBE_UPLOAD_KEY_ALIAS` | Alias of the private signing-key entry. |
| `AGENTIBE_UPLOAD_KEY_PASSWORD` | Private-key password. For PKCS12 this normally matches the store password. |
| `JAVA_HOME`, `ANDROID_HOME` | JDK 21+ and Android SDK location. The verification tooling uses installed stable build-tools. |
| `AGENTIBE_ANDROID_VERSION_CODE` | Integer above the last Play upload; supported range 5–2100000000. |
| `AGENTIBE_ANDROID_VERSION_NAME` | Semantic release version; defaults to 0.1.4. |
| `AGENTIBE_MOBILE_ORIGIN` | HTTPS backend origin; defaults to `https://agentibe.com`. Set before building/syncing. No production HTTP or arbitrary remote web code is loaded. |
| Firebase files | Configure each Android package separately; place its `google-services.json` in that role's `android/app` directory. Files are gitignored. Configure matching server push credentials separately. |
| Backend providers | Configure buyer browser Google sign-in, SMTP/support delivery, push and authorised supplier connections on the backend. Supplier sign-in remains company-email based. |
| Play Console | Verified developer identity, app records, Play App Signing, reviewer access, actual screenshots, content rating, target audience, permissions/data-safety declarations, real operator/privacy details and account-deletion URL. |

No production upload key was generated during engineering verification. Disposable
test keys are deleted after testing. Do not put signing keys on the public web
server or in application assets. APIs requiring certificate fingerprints must use
the actual Play App Signing certificate where appropriate, which differs from the
upload certificate. Current buyer Google sign-in uses browser approval and its web
callback configuration.

## Local release build

In `mobile`, with the settings above supplied to the process:

```text
npm ci --ignore-scripts
npm run build
npm test
npm run test:accessibility
node scripts/native.mjs sync buyer android
npm run android:release -- buyer --check
npm run android:release -- buyer
```

Use `seller` for the other app. Install Playwright Chromium once for browser tests,
or select a locally installed Edge through `AGENTIBE_BROWSER_CHANNEL`.

The release script verifies the APK signer and AAB certificate against the configured
upload key, checks the package ID and rejects a debuggable APK. Outputs are under
`mobile/<role>/android/app/build/outputs/`, including `release-verification.json`.
Save the R8 `mapping/release/mapping.txt` with every distributed version.

The one-time launcher-resource migration may require Gradle `:app:clean` when
upgrading a pre-existing local Android build directory. CI starts from clean source.
Never uninstall the real app to fix a build cache; that would remove its local data.

## GitHub manual packaging

Configure the `android-release` environment, restrict it to the main branch and set its protection/reviewer settings.
For each role, add these environment secrets, substituting `BUYER` or `SELLER`:

- `AGENTIBE_BUYER_UPLOAD_KEYSTORE_BASE64`
- `AGENTIBE_BUYER_UPLOAD_STORE_PASSWORD`
- `AGENTIBE_BUYER_UPLOAD_KEY_ALIAS`
- `AGENTIBE_BUYER_UPLOAD_KEY_PASSWORD`

Run **Android signed release packages**, select the role and a fresh version code.
The workflow runs package/accessibility tests before preparing the upload key,
builds and verifies the release, and retains artifacts for 14 days. Download and
review them, then upload the AAB to an appropriate Play test track manually. The
workflow deliberately has no publisher credentials or automatic store rollout.

## Acceptance that cannot be replaced by configuration

Automated accessibility checks cover guest/authentication screens, all nine supplier
dashboard tabs with synthetic data, enlarged/RTL layouts, drawer focus, dialogs,
deletion consent and support retries. This is not a complete TalkBack or accessibility
certification. Human screen-reader testing, additional devices/font sizes and real
account/data journeys remain necessary.

The account-deletion path is request capture. The operator must verify ownership,
carry out deletion/anonymisation across its systems/providers, explain legally
retained records and confirm completion. The current operator/legal/retention drafts
must be finalised, and mailbox delivery must be verified. No automatic erasure job
or legal-retention decision is claimed by the request UI.

Real supplier/AI/checkout/refund tests, camera/gallery permissions, Firebase delivery,
offline/background recovery, Google approval, Play internal-track testing and store
review remain release gates. Successful signed builds do not prove those outcomes.

## Primary references

- [Android adaptive icons](https://developer.android.com/develop/ui/compose/system/icon_design_adaptive)
- [Android accessibility guidance](https://developer.android.com/guide/topics/ui/accessibility/apps)
- [Android app signing](https://developer.android.com/studio/publish/app-signing)
- [Play preview assets](https://support.google.com/googleplay/android-developer/answer/9866151)
- [Play account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111)

Deployment note: update the Ubuntu website to this commit before relying on the new
`/account-deletion` information link. No server deployment is part of the local APK
installation. Play-signed apps cannot update an existing debug install signed by a
different key; use a separate test device/profile or plan preservation of local
records before that first distribution transition. Nothing automatically uninstalls
the normal Buyer/Seller apps.
