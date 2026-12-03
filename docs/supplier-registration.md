# Supplier registration and authentication — 15 November 2026

Implemented in the running VS Code project and included in the portable source archive.

- Supplier login now links directly to `/supplier/register` and `/supplier/password`.
- Registration collects company name, HTTPS website, country, business type (ecommerce/products, services, both or other), offerings, representative name and position, company email, password and password confirmation.
- The company email must match the website domain; known personal email providers are rejected. Domain matching does not verify mailbox access or business ownership.
- Required terms acceptance is checked on both client and server. The stored record includes the profile, accepted terms version, text digest and server timestamp. Passwords are excluded from the profile and stored using the existing scrypt hashing.
- The included registration conditions cover representation, accurate information, authorised access, security and supplier responsibility. They do not replace the separate commission agreement or set new rates. Final commercial/legal terms remain a launch preparation item.
- Google sign-in is restricted to buyers on both frontend and backend. Supplier Google OAuth starts and callbacks are rejected.
- Password change requires the current password and a confirmed new password. All supplier sessions are revoked after a successful change. Email-based forgotten-password recovery is not connected.
- Existing website research is retained. New registrations create a resumable website profile without granting verification, API access or live supplier status. Research, commission agreement, connection testing and operator approval remain separate steps.

Validation: 184 regression tests passed, including isolated registration, consent, company-email, password/session and Google-role checks. Browser checks passed at widths 1440, 768, 390 and 320 pixels without horizontal overflow or JavaScript errors.


## Authentication design revision — 15 November 2026

Buyer login/signup and supplier login/registration/password change now share the Agentibe green-and-lime account design: consistent typography and spacing, full-width actions, grouped company fields, keyboard focus styling, mobile controls, accessible status announcements and show/hide password buttons. Buyer signup includes password confirmation; mismatches block submission. Supplier company-email restrictions and required terms acceptance remain in force. Google sign-in remains buyer-only and is shown as unavailable when not configured.

Browser validation covered five screens at desktop and mobile widths (1440, 768, 390 and 320), password visibility controls, mismatch prevention and recovery after a rejected submission. No real accounts were created by the design checks. Downloadable source and extension assets were synchronized.
