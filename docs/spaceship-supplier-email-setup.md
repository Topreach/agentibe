# Supplier verification email — Spaceship / Spacemail

Mailbox supplied by the owner: `support@agentibe.com`. No mailbox password is stored in this document or requested in chat.

## Existing automatic behaviour

The PostgreSQL supplier signup route automatically requests a verification email after creating an account when account mail is enabled. A durable encrypted job is processed by the shared business worker. The email contains a 30-minute link; the supplier must explicitly confirm it. Reusing, expiring or superseding the token prevents verification. Verification records inbox access; website eligibility, ownership, terms and connection tests remain separate. Eligible connections are reconsidered automatically after verification.

If delivery setup or queueing is unavailable, the account remains accessible and the response marks verification as not configured or unavailable. The supplier overview and Account & Settings provide verification status and a deliberate resend action. An email being queued or accepted by SMTP is not proof that it arrived.

## 1. Check the actual service configuration files

On Ubuntu, inspect file paths only:

```bash
sudo systemctl show --no-pager agentibe-shared-web.service agentibe-shared-worker.service \
  -p Id -p EnvironmentFiles -p WorkingDirectory
```

Both services must load the intended shared configuration. The previously observed path was `/etc/agentibe/shared.env`; use the actual reported file if it differs. Edit it privately with `sudoedit`, preserve the existing values, and set exactly:

```text
AGENTIBE_ACCOUNT_MAIL_ENABLED=1
AGENTIBE_PUBLIC_ORIGIN=https://agentibe.com
```

The email flag is `1`, not `true`, in this runtime. Do not replace the environment file or change database/key-ring settings. Restart both services in the agreed release/maintenance window so web queues mail and worker handles that queue:

```bash
sudo systemctl restart agentibe-shared-worker.service agentibe-shared-web.service
sudo systemctl is-active agentibe-shared-web.service agentibe-shared-worker.service
curl --fail --silent --show-error http://127.0.0.1:4173/health/ready
printf '\n'
```

## 2. Configure SMTP privately in Admin

Sign in as the owner, complete the password/authenticator confirmation when requested, then open **All settings → Email connection**.

| Field | Value |
|---|---|
| Sender email | `support@agentibe.com` |
| Sender name | `Agentibe` |
| SMTP hostname | `mail.spacemail.com` |
| Encryption and port | TLS / SSL — `465` |
| SMTP username | `support@agentibe.com` |
| SMTP password | Enter the mailbox password privately in Admin |
| Reply-to | `support@agentibe.com`, if this inbox is monitored |

Confirm the mailbox is active and SMTP access is enabled in Spacemail Manager/webmail. Spaceship documents the full mailbox address as username and port 465 for encrypted outgoing SMTP: [Spacemail connection settings](https://www.spaceship.com/en-GB/knowledgebase/connect-spacemail-to-email-client/).

Use **Save & verify connection**. Successful verification saves the encrypted connection and automatically grants outgoing permission when the server flag is active. After fixing a server flag that was previously disabled, save and verify again; rechecking SMTP login alone does not grant the saved outgoing permission.

## 3. Confirm a real message arrives

Use **Send test email** to an inbox you control. Inspect Email operations for queued/accepted/failed/uncertain status and the recipient inbox/spam folder for receipt. Accepted SMTP submission and confirmed delivery are different outcomes. If submission is uncertain, check the provider/inbox before sending another message.

Create one authorised supplier test account using a company email associated with its website, or use **Send verification email** on an existing unverified supplier account. Confirm automatic signup queueing, receipt, the expected HTTPS link, explicit verification and the dashboard's verified state. Try an expired/used link and resend. Do not send tests to unrelated suppliers or enable commission collection for this check.

## 4. Check DNS and sender authentication

At the authoritative DNS provider, compare the domain's MX, SPF, Spacemail DKIM and DMARC records with the owner's Spacemail configuration. Add Spacemail to the existing SPF policy rather than creating a second SPF record. Copy the account-specific DKIM value from Spaceship; do not invent it. Review other authorised sending services before changing SPF or enforcement policies.

Spaceship's records and account-specific DKIM instructions are in [DNS setup for third-party domains](https://www.spaceship.com/en-GB/knowledgebase/spacemail-dns-records-third-party-domain/). DNS lookups from the local review environment timed out, so the actual domain records have not been verified here.

## Scope and current evidence

Application signup tests verify automatic queueing, disabled-delivery reporting and account preservation when mail fails. Dashboard tests exercise verification status and deliberate resend against synthetic responses. No real SMTP login, email submission, DNS change, Ubuntu edit or service restart has been performed from this workspace. SMTP credentials and server access remain necessary to complete activation.

SMTP config connects outgoing sending only. It does not import mail received by `support@agentibe.com`; the application's authenticated inbound relay is a separate integration.
