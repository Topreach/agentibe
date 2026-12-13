# iPhone Expo Go preview

This is a separate test harness for Agentibe Buyer Bot and Agentibe Seller Bot. The existing production/native projects remain Capacitor projects in `mobile/`; Expo Go cannot execute their native plugins.

## Start on Windows, macOS or Linux

```sh
cd expo-preview
npm ci
npm run buyer
```

Or start with Seller selected:

```sh
npm run seller
```

Install Expo Go for SDK 58 on the iPhone. Keep it on the laptop's Wi-Fi and scan the terminal QR using the iPhone Camera app. The preview has Buyer/Seller tabs, Back, Home, Reload and Test info. Stop Metro with Ctrl+C.

If another Metro instance is running, stop it or use `npm run buyer -- --port 8087`. The scripts use a Node launcher, so no operating-system-specific environment-variable syntax is required.

The backend defaults to `https://agentibe.com`. A developer can set `EXPO_PUBLIC_AGENTIBE_ORIGIN` to an authorised HTTPS staging origin before starting Metro. This is a public URL, never an OpenAI key or credential. `.env` files are excluded from Git. Loopback on the laptop is not the iPhone's loopback.

## What this validates

- The current hosted mobile web interface, layout, keyboard, forms, navigation and email sign-in.
- Both role workspaces, using the same backend as the website.
- Supplier links open outside the preview after confirmation. Unsupported URL schemes and admin navigation are blocked by the preview navigation policy.
- Safe-area layout, recoverable load errors and role-specific starting screens.

It requires internet access and does not provide offline catalogue/search. It does not install two independent native apps; the two roles are selectable in one Expo preview project.

## Separate native release tests

Expo Go is not a substitute for running the signed Capacitor iOS apps on an iPhone. Native push/APNs, native camera bridge, production Google OAuth/session handoff, deep links, native permissions, App Store signing and store distribution require the actual iOS build. Use email sign-in for this preview. Opening Google login in Safari does not automatically transfer a Safari session into this WebView.

The navigation policy is not server authorisation; private admin routes still require server-side admin credentials. No API keys or account databases are bundled. The test harness loads the hosted web application rather than declaring it a standalone production native release.

## Developer verification

`npm test` validates role/origin/navigation rules. `npm run check` verifies Expo-compatible dependencies. `npm run export:ios` compiles the real iOS JavaScript bundle; it does not build/sign an IPA or validate a physical iPhone.

SDK 58 dependencies are pinned by `package-lock.json`. A scoped `@expo/fingerprint` override uses patched minimatch 11.0.13. Fingerprint generation and iOS bundle export are checked after that override; audit reported zero known vulnerabilities during this stage.

Sources checked 13 December 2026: [Expo Go limitations](https://docs.expo.dev/faq/), [WebView included in Expo Go](https://docs.expo.dev/versions/latest/sdk/webview/), [current Expo Go SDK](https://expo.dev/go).
