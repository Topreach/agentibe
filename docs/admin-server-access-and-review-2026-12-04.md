# Private admin access and configuration review

Reviewed 4 December 2026. Local implementation and simulated verification are distinct from configuration on the Ubuntu host. No remote server configuration, live email, Google account, provider charge or real administrator credential was changed by this review.

## Sign in on the deployed website

Open **https://agentibe.com/admin/login**. Use the private administrator account created on that server. Buyer Google sign-in and supplier credentials cannot grant admin access. There is no default password and no public administrator registration.

If no administrator has been created, provision one interactively on Ubuntu. First inspect the service's runtime user and environment-file locations without printing environment values:

```bash
systemctl show agentibe -p User -p WorkingDirectory -p EnvironmentFiles
```

From `/opt/agentibe`, run the existing provisioning script as that same service user, loading the same protected environment file. For the standard `/etc/agentibe/agentibe.env` location and the existing Node 24 runtime:

```bash
node --env-file-if-exists=/etc/agentibe/agentibe.env scripts/admin-account.mjs intelligence@resultscaleai.com
```

Use the actual service environment file if it differs. If the service has a dedicated non-root user, run the command as that user; do not create a root-owned database that the service cannot use. The `AGENTIBE_ADMIN_DB` setting must match the running service. Without an override, the script and service use `/opt/agentibe/work/admin-auth.sqlite`. The script asks for a password and confirmation through hidden terminal prompts, requires 15–128 characters and does not print or save the plaintext password. Its temporary provisioning session is now revoked immediately.

Existing-account creation is rejected. Do not delete an authentication database to recover access. Admin self-service recovery is not implemented. Do not reuse supplier or buyer recovery routes.

## Configuration centre

| Section | Implemented behaviour | External or remaining work |
| --- | --- | --- |
| Platform profile | Brand, support email, HTTPS origin, language and time zone; validated settings and revision checks | Confirm the deployed origin and proxy configuration |
| Buyer Google sign-in | Dedicated buyer OAuth configuration, encrypted secret, exact callback, explicit disable | Create the Google web client and test a real buyer sign-in. Origin changes are now rejected while an enabled callback points elsewhere |
| Email connection | Encrypted SMTP credentials, public DNS pinning, TLS, connection verification, explicit outbound/inbound permissions | Sender acceptance, inbox delivery, receiving relay, DNS authentication and real bounce testing |
| Email templates | Validated placeholders, edit, safe text preview, deliberate reset and stale-revision protection | Connected support/activity queues are labelled separately from library-only event templates; not every library entry has an automatic sending workflow |
| Payments & commission | Read-only provider/mode/worker inspection, server setup guidance and link to commission controls | Eligible provider account, protected keys, signed events, supplier mandates and real sandbox reconciliation. No buyer funds or supplier payouts |
| Admin access & security | Own active-session list, current-session indication, password reauthentication to revoke other sessions, audit entry | Administrator MFA, granular permissions and admin recovery remain release gaps |
| Service readiness | Private checks for configured services, engineering gaps and required acceptance | A configuration inspection is not production certification |

Unsaved configuration edits now warn before changing settings sections or leaving Configuration through the admin navigation. Settings operations block navigation while active. Restoring an email default requires confirmation. The commission provider selector preserves the selected provider instead of reverting to the first entry.

The new `/api/admin/security` route requires the admin cookie, same-origin JSON on writes, explicit confirmation and the current password. A failed password check leaves other sessions intact. Only the current administrator's sessions can be revoked. Session tokens, token hashes, provider keys, SMTP secrets and Google secrets are absent from the UI responses. Google identity linking is explicitly rejected by AdminAuth as well as by the public routing layer.

## Research and verification

- [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) and [MFA guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html): reauthentication for sensitive account controls; MFA remains a recorded development gap.
- [Google web-server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server): authorised redirect URI matching and separation of OAuth client setup from a completed sign-in test.
- [Nodemailer SMTP](https://nodemailer.com/smtp): verification checks the connection and authentication; sender acceptance and inbox delivery require actual message testing.

Targeted backend/HTTP tests cover cross-role and cross-origin denial, hidden credentials, Google isolation, stale settings, SMTP TLS and private-network protection, template validation/preview/reset, own-session reauthentication and preservation of the current browser. Isolated DOM checks cover all seven settings views, unsaved-change protection, preview safety and read-only payment inspection. No real provider request was sent. Browser rendering/desktop-mobile visual acceptance remains outstanding because the browser host was unavailable in this session.

Final local validation: 536 application/regression tests passed; 22 approved connector source files matched their inventory; all seven configuration sections passed isolated DOM interaction checks. No live deployment or provider validation is claimed.


Superseding security implementation: [production web/admin security release](production-admin-security-2026-12-04.md). Administrator MFA, role-based permissions, one-use recovery and password/session lifecycle controls are now implemented. Earlier statements here that these admin controls still require development are historical. Configuration and real-environment acceptance remain pending.
