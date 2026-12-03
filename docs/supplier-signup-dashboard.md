# Agentibe supplier sign-up and dashboard

Updated 10 November 2026.

Confirmed journey: research company website as a guest → review company summary → create supplier account or sign in → supplier dashboard → configure each website API → test and approve before activation. Existing supplier workspace is reused.

Implemented in the local VS Code application: email/password registration after research; sign-in and sign-out; persisted supplier identity; account-bound draft recovery; server-side API setup and configuration-save gates; preservation of website summaries and nonsecret endpoints; a dashboard heading and signed-in identity. Existing sales/commission/review account services are not newly exposed as authenticated dashboard panels.

Security: scrypt password hashes (N=131072,r=8,p=1), random sessions with hashed server-side storage and eight-hour expiry, HttpOnly/SameSite cookies, same-origin writes, bounded attempts, account ownership enforced on the server. Claimed guest draft cookies cannot retrieve account data. This is local development: HTTPS deployment, email verification, password recovery, secure API credential storage and live activation remain to be completed. No supplier API secrets are collected by this dashboard.

Verification: 38 relevant tests passed, plus a Chrome fixture flow covering guest rejection, registration, research transfer, configuration save, reopening, logout, login recovery and duplicate-website protection without repeated AI research or browser errors.

Design sources: [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

## Company email requirement — 10 November 2026
Supplier registration now requires a company email matching one of the researched website hostnames (ignoring www) or an email subdomain of that hostname. Common personal email providers are rejected server-side, even if submitted as the website. Unrelated or lookalike domains are rejected. Suppliers whose store uses a subdomain should include their main company website when using its parent email domain. Existing accounts are not deleted or locked out; this rule applies to new registrations. Domain matching does not verify mailbox control, website ownership or business legitimacy. Email verification remains pending. Nine relevant tests and Chrome registration/recovery checks passed.
