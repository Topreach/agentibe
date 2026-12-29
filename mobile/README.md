# Agentibe mobile applications

Separate Android/iOS projects for **Agentibe Buyer Bot** (`buyer`) and **Agentibe Seller Bot** (`seller`). Shared mobile runtime and packaged interface code are in `src` and `scripts`; platform projects remain separate.

See [implementation, build and release status](../docs/mobile-apps-2026-12-04.md). The mobile workflow builds each Android/iOS project independently and retains successful debug Android APKs as separate seven-day test artifacts. These are not store releases.

No provider keys, signing secrets, account databases or remote web code belong in these packages.

Android icon/accessibility/signing setup: [release configuration](../docs/android-release-configuration.md). Production upload keys and store approval are not supplied by the engineering test builds.

iOS simulator/device archives and signed export: [iOS release configuration](../docs/ios-release-configuration.md). `npm run ios:release -- buyer --unsigned` requires macOS/Xcode; an unsigned archive is not a store release. `npm run test:web` checks the public homepage on desktop and phone, while `npm run test:accessibility` checks packaged role screens.

For separate Buyer Bot and Seller Bot iPhone interface previews through Expo Go, use the [two Expo test projects](../expo-preview/README.md). They do not replace or execute these separate Capacitor native projects.
