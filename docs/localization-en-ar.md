# English and Arabic rollout

Agentibe now ships a bundled English/Arabic interface instead of depending on a browser translation model. No translation provider, additional API key or new database migration is required for the interface.

## Included

- The homepage language menu and a language selector on buyer/supplier screens.
- Shared device preference, Arabic right-to-left layout, and authenticated account preference synchronization through `/api/account-language?role=buyer|supplier`.
- First-party interface translations for buyer requests, comparison controls, supplier registration, dashboard navigation, connection setup, account recovery and security. Untranslated messages fall back to English.
- Arabic built-in verification, password reset, deletion confirmation and supplier security-code emails. Queued mail captures the chosen language; old jobs without a language retain the English fallback.
- Same-version Arabic supplier registration terms with the original English text available in the confirmation dialog. The canonical version and digest remain unchanged.
- Arabic subtitles for the existing homepage overview. Its narration remains English.
- Arabic response instructions for buyer conversation and brief extraction when Arabic is selected. Original evidence quotations, identifiers, specifications and financial values must remain intact.
- The shared web assets are included in buyer/seller mobile builds; the native bridge permits only the current role's language-preference endpoint.

## Data boundaries

`public/locale-catalog.js` contains first-party UI copy. `public/locale-runtime.js` translates explicit `data-i18n` markers, marked attributes, fixed navigation/form slots, and deliberately bound messages. It does not scan arbitrary visible text for translation.

Never pass a company name, product title, buyer message, search-history entry, supplier description, password, API credential, recovery code or other source record to a UI translation helper. A supplier named **Overview** must remain **Overview**, even though Overview is also a translated navigation label. Browser acceptance tests cover this case.

Use `AgentibeLocale.setText(element, englishCopy)` for fixed UI copy and `setMessage(element, template, parameters)` for parameterized UI messages. Parameters are inserted as text, not HTML. Bindings update text nodes so language changes do not remove form controls or wipe entered values. `mark()` is only for escaped, first-party labels inside existing HTML templates.

Language selection does not select a country, perform currency conversion, change prices or normalize a supplier's terms. Country choices retain ISO values. Comparison groups and all returned records stay in place when switching languages. Supplier text remains in its original language, with a disclosure in the comparison view.

## Account and mail behavior

The preference endpoint uses the buyer/supplier session, rejects cross-site writes and unsupported languages, and writes only the authenticated user's `account_language` document. That document is removed during account deletion. Anonymous users retain a local preference. Failed/offline preference synchronization does not block local language selection.

English custom account-mail templates are preserved. Arabic currently uses the bundled account-security templates; the admin template editor has not acquired separate Arabic customization fields. Existing SMTP permission, token validation, queue idempotency and expiry rules still apply. Language selection does not enable mail delivery.

## Release checks

```text
npm test
npm --prefix mobile test
npm --prefix mobile run build
cd mobile
npx playwright test --config playwright.web.config.mjs localization.spec.mjs
```

The localization browser tests cover desktop, phone and small-phone widths: selection without browser translation, persistence, independent location, Arabic registration terms, preservation of input/password fields, unchanged supplier identity and all twelve comparison records. Model-request tests use synthetic responses to check language instructions and evidence boundaries; mail tests inspect messages without sending live email.

Before public launch, have an Arabic speaker review the copy and test real Arabic requests against the configured model and authorized supplier connections. Check receipt of Arabic account emails on the Ubuntu installation. These local tests do not establish live model quality, SMTP delivery, PostgreSQL interoperability or physical-device behavior.

The admin workspace, full canonical legal pages, some advanced technical guidance, provider error details and custom/source content remain English or their original language. Arabic registration terms are a convenience translation and still need editorial/legal review. The selector offers only English and Arabic; additional languages need a catalog, layout and acceptance review.

Native store binaries must be rebuilt and tested after updating the web bundles. This change does not publish Android/iOS releases or deploy the Ubuntu server.

## Local verification — 31 December 2026

- Application suite: 851 passed, 4 skipped, no failures.
- Browser regression: 75 passed across desktop, phone and small-phone layouts, including the 12 localization cases.
- Mobile unit suite: 17 passed.
- Buyer and seller mobile web builds: successful.
- Homepage buyer screenshots and source fingerprints: regenerated from the actual application.
- Source-secret scan: no findings in its tracked-file/public-archive scope.

The existing local review server was refreshed at `http://127.0.0.1:4206/`. Open `/?lang=ar` for Arabic. GitHub and Ubuntu deployment are separate from these local changes.
