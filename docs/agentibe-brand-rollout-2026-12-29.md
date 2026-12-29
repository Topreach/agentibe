# Agentibe AI branding rollout

The selected Agentibe AI identity now replaces the old letter-only marks across the shared website, buyer and supplier workspaces, administrator sign-in and dashboard, legal/support pages, app installation surfaces, role extensions and the older extension preview. The restored homepage layout is retained.

## Assets and builds

The approved source PNGs are versioned under `public/brand/` as `agentibe-ai-master-v2.png`, `agentibe-ai-wordmark-v2.png` and `agentibe-ai-icon-v2.png`. Generation prompts are recorded in `agentibe-ai-brand-v2.md`. Production exports are `public/agentibe-logo.png` (trimmed transparent wordmark) and `public/agentibe-logo-icon.png` (square symbol). The SVG favicon embeds first-party raster artwork; it is not a BIMI vector master.

`npm run brand:build` exports public/PWA icons, both role extensions' icon sizes, opaque RGB 1024px iOS/Expo icons, iOS launch artwork and the social-sharing image. This uses the project's browser artwork workflow and requires the mobile Playwright installation and an available browser. Set `AGENTIBE_BROWSER_CHANNEL=msedge` on Windows when using installed Edge. Role names distinguish the buyer and supplier apps while they share the same brand symbol.

`node mobile/scripts/icons.mjs` refreshes Android adaptive icons and the monochrome layer. `node mobile/scripts/export-artwork.mjs` regenerates store source artwork. `npm run extensions:build` rebuilds role packages and the legacy preview; the role package versions are 0.2.1 and legacy preview is 0.6.1. `npm run build` in `mobile/` refreshes local buyer and seller bundles. Publishing signed Android/iOS releases or extension store updates remains separate from committing source and downloadable ZIPs.

## Email

All built-in SMTP senders now add escaped HTML, a trusted inline CID logo attachment and clickable same-origin HTTPS action links. Existing plain text remains present as the fallback part. No verification link, expiry, queue ownership, SMTP permission, provider credential, TLS rule or sending gate is removed. Artwork comes from one fixed first-party file; recipient content cannot select attachment paths or fetch external images. Test and account emails share the branding.

This changes the logo inside newly sent emails after deployment. It does not install an inbox sender avatar, issue a logo certificate, change DMARC enforcement or guarantee BIMI display. Inbox/provider setup remains separate. No real email was sent during this local implementation.

## Validation

- Full application suite: 832 passed, four PHP-dependent skips, no failures (before adding two additional passing MIME/shared-sender checks).
- Focused branding, actual MIME construction, managed SMTP sender, static routes, cross-platform sizes and extension ZIP checks passed.
- 42 homepage/dashboard/branding browser checks passed across 1440px, 390px and 320px widths. A further 45 public-route/branding browser checks passed, including legal pages and supplier API guidance.
- Mobile buyer/seller web bundles built; all 14 mobile checks and four Expo preview checks passed.
- Connector contract suite: 18 passed and two PHP-dependent skips.
- Updated Buyer Bot screenshots are captured from the actual anonymous application and carry matching source/brand asset fingerprints.

SMTP testing uses synthetic providers and Nodemailer's stream transport, not live recipients. Browser email preview verifies layout with the inline image mapped to its identical first-party asset; MIME tests verify the actual Content-ID attachment. Native binaries, installed-device appearance, inbox rendering in Gmail/Outlook and store acceptance remain deployment/device checks.

Deploy the committed revision using the established new-release/backup/rollback procedure. Refresh browser assets after deployment, then send one authorised test email and inspect its logo, plain-text alternative, verification link and inbox receipt. Existing SMTP settings remain in the protected shared configuration and database.
