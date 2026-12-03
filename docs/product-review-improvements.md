# Product review improvements

3 December 2026 · Implemented in the current local application

## Image delivery

Preserved the existing artwork and original PNG files. Added WebP versions with
maximum width 1,280 pixels, plus 640-pixel variants. The public homepage and its
JavaScript-inserted diagrams now use responsive sources, explicit dimensions and
asynchronous decoding. The main hero retains high fetch priority; lower-page photos
retain lazy loading.

| Image | Original PNG bytes | Full WebP bytes |
|---|---:|---:|
| Business collaboration | 2,418,552 | 112,626 |
| Supplier portrait | 2,058,668 | 76,694 |
| Example chair | 2,172,877 | 117,600 |
| Global hub | 1,786,436 | 76,258 |
| Buyer story (additional retained asset) | 2,155,906 | 136,496 |

The four unique large homepage assets total **8,436,533 → 383,178 bytes**, a **95.46%**
reduction at their full optimised resolutions. Browsers may use smaller variants.
This is an asset-byte reduction, not a measured 95% improvement in total load time.
Fonts, JavaScript, network latency and rendering still contribute to page speed.

## Page metadata and sharing

Added server-rendered titles and descriptions for buyer/supplier entry, authentication,
dashboard, support, setup, mobile and app-discovery routes. Public buyer and supplier
pages have distinct identities before JavaScript runs. Mobile tab titles retain Buyer
or Seller rather than switching to a generic mobile label.

Public pages include canonical URLs, Open Graph and Twitter summary-card metadata
and a branded 1,200 × 630 JPEG sharing image derived from the existing globe artwork.
Private account/admin pages receive noindex/nofollow and omit public sharing tags.
No private account, query token or dashboard content is embedded in the preview.

## Public HTTPS / ngrok origin handling

Added a common origin helper for existing HTTP origin and secure-cookie checks.
`AGENTIBE_PUBLIC_ORIGIN` pins the public website origin. It is recognised through
a loopback proxy only when Host or X-Forwarded-Host exactly matches that declared
origin. Arbitrary remote forwarded headers do not establish HTTPS trust. Foreign
browser origins remain rejected.

For the existing shared development address, stop the old Agentibe process with
Ctrl+C, then run these in Windows Command Prompt:

```cmd
set "AGENTIBE_PUBLIC_ORIGIN=https://mesocratic-jin-requisitely.ngrok-free.dev"
npm start
```

Keep ngrok running separately. Use the actual currently assigned domain if it changes.
This does not add tunnel authentication or publish a production deployment. Keep
access restricted to authorised reviewers and use review/test accounts.

## Google sign-in: remaining account setup

Safe local inspection found no configured Google OAuth client ID, client secret or
callback. No credentials were printed, created or changed. Email authentication is
preserved. Google sign-in was not falsely enabled and no Google request was sent.

Configure **Admin → Configuration → Platform profile** with the public website
origin, then **Google sign-in** with the real OAuth client credentials. Register this
exact authorised redirect URI in the corresponding Google Cloud OAuth client:

```text
https://mesocratic-jin-requisitely.ngrok-free.dev/api/auth/google/callback
```

Enter the secret only in the private admin configuration field; do not paste it into
chat or commit it to source. Enable Google sign-in after those values are configured,
then test the actual buyer OAuth round trip through the public HTTPS address. Supplier
authentication remains company-email/password based. Domain changes require updating
the public origin and authorised callback together.

## Verification

**443 full application tests passed, zero failures/skips.** New checks cover correct
buyer/supplier metadata, one description per page, public sharing tags, private-page
robots rules, WebP asset budgets and routes, smaller variants, trusted loopback origin,
Secure cookies and continued rejection of foreign origins through actual HTTP.

The optimised collaboration image and sharing card were visually inspected. Browser
page-level visual verification remains pending because the browser access host was
unavailable. No live ngrok page-load timing, social-crawler refresh or Google account
sign-in was performed. Third-party social platforms may retain old preview caches.

The full portable source and ZIP include these changes. No real email or commission
collection was enabled, no supplier account was altered, and no new runtime package
dependency was added.
