# Automatic supplier connections and account participation

Updated 9 December 2026. This supersedes routine manual connection approval in earlier pilot documentation.

## Automatic connection

After a passing supplier-dashboard or connector known-item search, Agentibe automatically checks company-email verification, the website-specific read-only API authorisation, current commission acceptance, a current matching configuration/test, allowed website/category scope and absence of account/identity restrictions. The system records its test and authorisation references; the supplier and administrator no longer type routine authority evidence or approval reasons. Email verification and acceptance of updated commission/billing terms also queue automatic activation. The shared worker consumes both the new activation queue and older pending review jobs, so eligible existing requests do not need routine operator approval. Replaying an unchanged active connection preserves its generation. The legacy finish-connection action also runs these automatic checks for websites tested before this revision. An incomplete prerequisite returns setup guidance rather than publishing the website. Failed/empty/stale tests do not activate it.

Automatic activation enables read-only buyer discovery. It does not grant independent business-verification credentials or bypass supplier-site order proof and commission mandates. Existing same-revision media/attribution approvals are retained; a changed configuration cannot inherit their scope automatically. Accounts suspended, removed or closed cannot reactivate themselves. Admin can pause/resume a website or restrict an account; automatic retries cannot undo an admin pause; administrative restriction decisions still record evidence and a reason.

## Complaints and warnings

Buyer complaints enter admin support for investigation. Admin sends a supplier correction query and records the result after examining evidence. Closing a query with the formal warning decision increments the count of distinct confirmed warnings. Duplicate commands do not increment it twice. Raw complaint counts, negative reviews and unconfirmed allegations do not block a business automatically.

The default blocking threshold is three confirmed warnings. The owner can change it from All settings > Supplier participation (1–20). Changes apply when a subsequent warning is confirmed; they do not retroactively mass-block accounts. At the threshold the account is removed from discovery, sessions/connection credentials/device subscriptions are revoked, order-reporting secrets disabled and removed, and hashed canonical website/company-email identities are placed on the registration denylist. Explicit admin removal uses the same identity block. Account and financial/case evidence remains for administration. Blocking known identifiers cannot establish that a person using entirely new identities is the same operator; identity investigation remains operational work.

## Supplier account deletion

Supplier dashboard > Account & Settings > Delete supplier account requires the current password, typed DELETE and explicit confirmation. It closes access, removes catalogue credentials and device subscriptions, invalidates reset/verification links, removes onboarding drafts, anonymises active account identity/profile fields and signs out all supplier sessions. A retained authentication tombstone preserves existing foreign keys; no usable original password or original draft token remains. Orders, commission ledger entries, complaints and audit evidence are not destroyed or presented as waived debt.

An otherwise unrestricted supplier with no unresolved financial obligations can register again after closure. Outstanding balances, pending order-confirmation reports, suspension/removal or confirmed warnings retain identity restrictions and website reservations for reviewed resolution; deleting an account cannot reset these obligations or evade a participation restriction. Supplier-scoped incoming/outgoing and transaction records retained for reconciliation are subject to the platform retention policy; this feature does not claim to erase backups or every historical personal-data record.

## Deployment and verification

Generic PostgreSQL documents store lifecycle, policy and identity-block records. Schema remains version 3; do not rerun imports or restore SQLite. Update both shared services to the new release. Local integration tests cover automatic activation, failed/unverified/restricted cases, formal warnings and replay, threshold configuration, credential fencing, password-confirmed closure and retained commissions. Browser checks exercise the actual settings form and sign-out flow. Live SMTP delivery remains a separate configuration/acceptance task.

## Verified release checks

638 application tests passed; four unrelated PHP-runtime tests were skipped locally. The complete PostgreSQL suite passed 228 tests across 43 isolated schemas, including multi-operator warning concurrency, identity-blocked signup, automatic worker activation/replay, current-password closure and retained commission obligations. Desktop/mobile browser checks passed the actual policy and account-deletion forms with no JavaScript errors; no real emails, charges or production account changes were made.

