# Account lifecycle release notes

This change implements buyer password recovery and email-confirmed buyer/supplier account deletion in the shared PostgreSQL runtime. It does not approve production release.

## Operator configuration

In Admin → Configuration → Privacy & account lifecycle, enter the approved operator name, address, jurisdiction, privacy contact, retained-record review period and reason. Publish only approved information. No business identity or statutory retention period is invented by the application. Automated deletion stays unavailable until the policy is published.

Use the existing verified SMTP configuration and enable account delivery on both web and worker with `AGENTIBE_ACCOUNT_MAIL_ENABLED=1`. The business worker handles both buyer and supplier mail. A successful SMTP connection is separate from delivered email acceptance.

## Behaviour

- Buyer password recovery sends a purpose-bound one-use link, expires after 30 minutes and revokes existing sessions on successful reset. Unknown addresses receive the same response.
- Account deletion requires a signed-in request, a link sent to the registered inbox, and typing `DELETE`. Opening the email alone does not delete anything. Links expire after 30 minutes and become invalid after an identity, password or published-policy revision change.
- Confirmation immediately revokes sessions, mobile authorizations and device credentials, removes account identity, chat history, favourites and recommendation preferences, and disables supplier connections and stored connection secrets. The previous supplier dashboard password-only deletion endpoint now directs users to the email-confirmation flow.
- Necessary orders, commission, support/dispute evidence and audit records remain. Historical evidence can contain personal information; this is not a promise to erase every reference from immutable records. Their legal necessity must be reviewed by the operator.
- `retainedRecordReviewAt` schedules a review; it does **not** automatically destroy financial evidence. Backup expiry and legal holds are separate operational policies. The existing retention command cleans expired deletion tokens without pruning business records.
- Native Help → Privacy & account requests the same email-confirmation flow. Account screens also link to self-service deletion.

## Validation

Local isolated PostgreSQL tests cover cross-process password reset, encrypted mail, token replay/expiry, password/policy changes, supplier closure and credential revocation. Root and mobile suites and browser checks are recorded in the implementation handoff. These use fixtures, not live customer accounts or real provider deliveries.

Validated locally: 836 root tests passed (four PHP-dependent skips), 261 full shared PostgreSQL checks passed, ten final lifecycle/retention checks passed, 15 mobile checks passed, and 18 connector contracts passed (two PHP-dependent skips). Chrome rendered all four recovery/deletion screens without application errors. Both native web bundles built; the actual Buyer Bot homepage previews were refreshed. The tracked-source secret scan checked 1,282 files with no findings. These results do not establish physical-device acceptance or hosted CI status.

## Gates still open

This change does not close iOS login/store compliance, signed device/store acceptance, real supplier and payment acceptance, encrypted off-server recovery and delivered alerts, or measured production capacity. See the final launch review for the broader gate list. Provider acceptance and accurate published business terms cannot be inferred from source tests. No production database migration or feature-gate override is required for this change.
