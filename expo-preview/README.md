# Separate iPhone Expo Go projects

Agentibe Buyer Bot and Agentibe Seller Bot are independent Expo projects, matching the separate Android/native iOS application names. There is no combined app or role-switching screen.

| Project | Name | Local port | Preview native identifier |
|---|---|---|---|
| `buyer/` | Agentibe Buyer Bot | 8087 | `com.agentibe.buyer.preview` |
| `seller/` | Agentibe Seller Bot | 8088 | `com.agentibe.seller.preview` |

Each has its own configuration, entry point, icon, slug, URL scheme and Metro server. Shared interface code lives in `App.js`; a fixed role in each project configuration determines its workspace. The app blocks links into the other role and asks the user to open that other app separately. Shared code does not create a shared role-switching experience.

## Start on Windows, macOS or Linux

Install dependencies once:

```sh
cd expo-preview
npm ci
```

Start Buyer Bot:

```sh
npm run buyer
```

In a second terminal in the same directory, start Seller Bot:

```sh
npm run seller
```

Install Expo Go for SDK 58 on the iPhone. Keep it on the laptop's Wi-Fi and scan each project's terminal QR with the iPhone Camera app. Each QR opens its respective app. Stop each Metro server with Ctrl+C.

Use the same Expo account in Expo Go and the laptop's Expo CLI. A signed-in Expo Go client rejects a signed-out/offline development manifest. The launcher preserves the normal Expo login; it never signs out or changes accounts. The hosted Agentibe application needs internet access. `npm run buyer -- --port 8090` can override the default port. Role is determined by the project, not an environment switch. The two projects can run simultaneously.

The backend defaults to `https://agentibe.com`. A developer can set `EXPO_PUBLIC_AGENTIBE_ORIGIN` to an authorised HTTPS staging origin before starting Metro. This is a public URL, never an OpenAI key or credential. `.env` files are excluded from Git. Laptop localhost is not the iPhone's localhost.

## Preview and real app boundaries

Expo Go hosts each test project inside Expo Go. It does not install two signed home-screen applications or provide independent OS credential containers. The real native apps already live separately in `mobile/buyer` and `mobile/seller`, with production identifiers `com.agentibe.buyer` and `com.agentibe.seller`; the Expo preview identifiers use `.preview` to avoid confusing them with production builds.

This previews the hosted role-specific mobile interface, keyboard, forms, email sign-in and navigation. Native push/APNs, the native camera bridge, production Google OAuth/session handoff, deep links, native permissions, signing and App Store distribution require tests of the real native iOS applications. Use email sign-in in the Expo preview. Opening Google login in Safari does not automatically transfer a Safari session into the WebView.

API authentication remains server-side and role-scoped. The navigation policy is not a replacement for server authorisation. No credentials or account databases are bundled. There is no offline catalogue/search.

## Verification

`npm test` verifies role identities, distinct config/entry/icon files, removal of the combined entry, native-name alignment, HTTPS origins and cross-role navigation blocking. `npm run check` verifies dependency compatibility in both projects. `npm run export:ios` compiles two independent iOS JavaScript exports into `dist-ios/buyer` and `dist-ios/seller`; it does not build/sign IPAs.

Both live local manifest endpoints were checked for correct names, roles, slugs and matching Expo account identity. Physical Expo Go testing also requires the matching developer login described above. Physical iPhone appearance, keyboard, permissions and login still need device confirmation.

SDK 58 dependencies are pinned by `package-lock.json`. A scoped `@expo/fingerprint` override uses patched minimatch 11.0.13; audit reports zero known vulnerabilities during this stage.

Sources checked 13 December 2026: [Expo Go limitations](https://docs.expo.dev/faq/), [Expo monorepos](https://docs.expo.dev/guides/monorepos/), [app identity/configuration](https://docs.expo.dev/workflow/configuration/), [WebView in Expo Go](https://docs.expo.dev/versions/latest/sdk/webview/).
