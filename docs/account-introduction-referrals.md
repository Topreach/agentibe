# Buyer and supplier introduction referrals

Implemented locally: 2 January 2027. Commit, GitHub push, Ubuntu deployment and live acceptance are separate steps.

## User journey

Signed-in buyer and supplier workspaces have an expandable **Refer buyers and suppliers** panel above the footer. It displays the account's public introduction code and separate copyable buyer and supplier invitation links. Codes are stable, role-scoped opaque identifiers, not authentication credentials.

- Buyer link: `/buyer/login?mode=signup&ref=AG-...`
- Supplier link: `/supplier/register?ref=AG-...`

At signup, **Who referred you?** contains an optional editable code. A code from a link is prefilled; users can remove it. Leaving a nonempty code requires explicitly checking the confirmation box. Editing the code clears the checkbox. Codes accept 3–64 letters, numbers, hyphens and underscores and are normalised to uppercase. An arbitrary code is a claim, not verified partner membership.

The code is retained in role-specific session storage through website research and login navigation. The recorded account claim stores code, confirmation timestamp and `pending_verification`. Account signup does not look up or reveal a referrer's identity, contacts or other referred accounts. Existing-account login and Google account linking never replace historical introduction data. No existing-account attribution is retroactively attached through a later login.

Buyer browser Google signup carries the explicitly confirmed code in the existing protected OAuth transaction context and records it only when creating a new account. The native sign-in bridge has no referral context channel: when a code is entered, the UI asks users to use email signup or browser Google sign-in instead of silently dropping the introduction.

## Storage and administration

Local buyers: `buyer_account_introductions`, one claim per buyer with a foreign key. Buyer creation and claim insertion share a transaction. Local suppliers: `supplier_registration.profile_json.accountReferral`, alongside independently accepted supplier registration terms.

PostgreSQL: `agentibe_users.registration.accountReferral` for either role. No PostgreSQL schema-version change is required. Existing records without a claim retain null referral data. The offline auth importer preserves buyer introductions from the verified SQLite snapshot; supplier profile imports already preserve the claim. Shared account closure/deletion clears registration metadata under the existing lifecycle handling.

The authorised PostgreSQL admin buyer and supplier directories display **Referrer** and **Pending verification**. Existing directory permissions remain enforced. Account owners can see only their own introduction and invitation links. Admin review/approval of a partner relationship is not implemented by this change.

## Commercial boundaries

This is account-introduction capture and sharing, not a completed partner programme or payout ledger. There is no code-to-approved-partner registry, fraud adjudication, automatic verification, referral-volume reporting, partner approval, commission assignment, account delegation or payment. These require the separately designed partner programme workflows. Sharing a personal referral link does not establish a signed commercial relationship.

Partner earnings, supplier sales attribution and payment evidence remain separate. `rewardsEnabled` is false. No supplier commission rates, checkout permissions, search ranking, accepted terms or live payment flags are changed. Unknown codes remain pending; do not promise that entering one creates a payable reward.

## Verification

```powershell
node --test test/account-referrals.test.mjs backend/test/role-auth.test.mjs backend/test/auth.test.mjs backend/test/supplier-registration.test.mjs test/startup-performance.test.mjs
npx --prefix mobile playwright test --config mobile/playwright.referrals.config.mjs
```

Isolated PostgreSQL acceptance uses `backend/integration/run-shared.mjs` with `shared-auth.test.mjs`, `shared-auth-import.test.mjs` and `shared-support.test.mjs`. Never run against production.

Browser fixtures use isolated temporary databases, fictional accounts and desktop/phone viewports. They exercise buyer consent/persistence, both invitation links, supplier removal/optional referral, and layout. Real Google provider login, native-device acceptance, partner approval and payouts are not certified by these tests.
