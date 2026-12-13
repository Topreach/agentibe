# Agentibe mobile applications

Separate Android/iOS projects for **Agentibe Buyer Bot** (`buyer`) and **Agentibe Seller Bot** (`seller`). Shared mobile runtime and packaged interface code are in `src` and `scripts`; platform projects remain separate.

See [implementation, build and release status](../docs/mobile-apps-2026-12-04.md). The mobile workflow builds each Android/iOS project independently and retains successful debug Android APKs as separate seven-day test artifacts. These are not store releases.

No provider keys, signing secrets, account databases or remote web code belong in these packages.

Android icon/accessibility/signing setup: [release configuration](../docs/android-release-configuration.md). Production upload keys and store approval are not supplied by the engineering test builds.

For an iPhone interface preview through Expo Go, use the separate [Expo test project](../expo-preview/README.md). It does not replace or execute these Capacitor native projects.
