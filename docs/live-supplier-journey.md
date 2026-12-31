# Live supplier-to-buyer acceptance

Status: prepared; the authenticated live journey has not been run. Public smoke checks are separate evidence. Use an authorised supplier website, controlled inboxes and dedicated test accounts. Keep passwords, API credentials, verification links, MFA/recovery codes and session cookies out of reports and chat.

## Required test inputs

- Supplier website and confirmed backend/connection method.
- A controlled supplier company inbox and a separate buyer test account.
- One exact published product/service and its source page, expected currency/price basis, availability and any approved images.
- Supplier country/service area and the buyer's intended search location.
- Confirmation that the test account may represent the supplier and receive a clearly labelled test enquiry.

A public company URL alone is not a compatible catalogue/service API. Do not guess backend identity or fabricate offers to make the test pass. Prefer an owned staging website where connecting a new account would interfere with an existing live supplier.

## Run in order

| Step | Action through the actual application | Evidence required |
| --- | --- | --- |
| Registration | Open `/supplier/register` in a fresh browser session, enter accurate authorised company details and a dedicated company email, and review/accept the displayed registration terms yourself. | Account created and its own dashboard is reachable. A pre-existing account does not prove the registration step. |
| Verification delivery | Check the actual supplier inbox and spam folder for the automatically generated verification email. | Receipt time, sender and correct destination; record metadata only. SMTP connection verification or queue acceptance alone is insufficient. |
| Email access confirmation | Open the email link privately and explicitly confirm. Refresh the supplier dashboard. | Company email now shows verified. Do not copy its token into the report. |
| Business details | Confirm website, offerings, country/service area and catalogue visibility. | Information matches the real supplier. Website research is separate from ownership verification. |
| Connection | Choose the actual backend. Install/pair the WordPress plugin, configure the native platform, or map the supported API as appropriate. Review permissions and commission terms yourself; use only the dedicated credential entry. | Correct website owns the connection and private access stays on the server. No administrator password is used as a catalogue credential. |
| Known-item probe | Run the dashboard connection test for the exact published product/service. | Real item returned; title, source URL, currency, price basis, variant and availability agree with the supplier. Unknown terms stay unknown; quotation prices remain null. |
| Activation | Check the website's final connection status after the probe and worker processing. | Active/published status, not merely reachable or sample retrieved. If approval or setup is required, record the blocker rather than bypass it. |
| Buyer request | In a separate buyer browser/profile, use the normal Buyer Bot. State the exact item/service, supplier location and appropriate quantity/budget constraints. Review the extracted brief and confirm the search. | AI interpretation succeeds and the supplier's real offer is returned. Record an AI failure separately; a manual search does not prove the AI step. |
| Compare and inspect | Open the result/comparison and any approved photo collection. | Supplier identity, price basis/currency, specifications, unknown charges and images match the source. No invented stock, quality verification or delivery promise. |
| Test enquiry | Send a clearly labelled enquiry only to the controlled supplier account: `AGENTIBE ACCEPTANCE TEST — please reply to confirm delivery. This is not an order or payment authorisation.` | Exactly one enquiry appears in that supplier's dashboard with the correct buyer request. No duplicate from a retry. |
| Supplier response | Open Enquiries in the supplier dashboard and reply to that test enquiry. | The same buyer can see the response on the matching conversation; another account cannot access it. |
| Notifications | Check the configured in-app alert and any enabled email notification on each side. | Actual receipt per channel. An unconfigured channel is recorded as not configured, not passed. |
| Re-login | Sign out and sign back in as each test role; complete existing MFA privately. | The enquiry/response persist and the roles remain separate. |

If an enquiry or handoff is disabled by read-only/pilot configuration, record that boundary and investigate its intended release scope. Do not disable controls or activate payment/commission collection to force a pass. No purchase, booking, charge or refund is part of this acceptance journey.

## Report back

For each row, record `passed`, `failed`, `blocked`, or `not_run`, the time, the visible status and a short redacted error. Distinguish observed application results from manual operator confirmations. Share screenshots only after removing account identifiers, tokens, codes and private correspondence. Do not mark the full journey passed until the supplier connection, buyer result, test enquiry and supplier response have all been observed.

The existing `tools/live-check` report intentionally remains anonymous/read-only and cannot certify these authenticated steps. Native Android/iPhone delivery, Google OAuth and payment sandbox reconciliation are separate acceptance sessions.
