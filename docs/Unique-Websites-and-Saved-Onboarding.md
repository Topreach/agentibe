# Agentibe — Unique Websites and Resumable Supplier Onboarding

10 November 2026

## Behavior

Supplier forms autosave business details and up to three website entries. Saved assessment and setup results are restored when the supplier returns in the same browser, so reopening the form does not trigger another paid AI assessment. A Save draft control reports whether server saving succeeded. Browser-side pending form data provides basic recovery if the tab closes before a network save; stale local data cannot silently replace a newer server revision.

Website identity is based on the public HTTPS hostname: lowercase, conventional www alias removed, page paths ignored. Distinct non-www subdomains remain separate. Query-string/credential/private URL rules still apply. This is not proof that two domains have the same owner; distinct domains are not merged based on content similarity.

A website already present in another onboarding draft produces a conflict, without revealing that draft's business information. Website reservations expire after 30 days of inactivity; form data is retained in the local development database pending a production retention policy. Registered supplier account create/add/update operations also check all accounts for canonical duplicate website identity; reassignment requires an ownership review rather than a duplicate account.

## Storage and privacy

Private SQLite database at work/supplier-onboarding.sqlite, with atomic transactions, a unique website key and optimistic form revisions. One-hour/AI rate settings remain separate. Saved assessment/setup results are written by server assessment/setup operations, never accepted as authoritative report fields in the draft-save payload. Only non-secret form fields are accepted. No supplier API keys are stored here.

An opaque random draft token is held in a persistent HttpOnly, SameSite=Strict cookie, with only its hash in the database. Current localhost development runs over HTTP. Production requires HTTPS/Secure cookies, authenticated supplier accounts, ownership verification, retention/recovery policies and account-linked storage. Browser form fallback lives in localStorage; it contains public onboarding fields only, not reports or secrets.

Recovery works in the same browser/profile while the draft cookie remains available (renewed for 30 days on successful saves). Cross-device recovery or recovery after clearing cookies still requires account sign-in or a secure ownership-recovery flow. Those account services are not implemented. The extension retains a basic device-local form draft; server-backed cross-device account synchronization is not connected there.

Account-level JSON domain services retain their existing single-process storage boundary. Production registration should use a database unique constraint over verified website ownership, coordinated with draft reservations; the public onboarding form still creates drafts, not active supplier accounts.

## Verification

91 automated tests pass. New tests cover canonical identity, cross-draft duplicate rejection, reopening the database with assessment/setup results intact, stale revision rejection, atomic rollback, invalid/secret field rejection, invalidation after a website change, and registered-account duplicate create/add/update.

Chrome test used an isolated test database and fixture assessment: filled a supplier registration, assessed once, closed the browser context, restored the session cookie in a new context, resumed business/website/Lagos state and saved report/setup, then saved another edit and reloaded. Assessment call count stayed one. A second browser context was rejected for the www/page-path variant of the same website. No page errors. No real supplier account registered and no paid AI call performed during this test.

Node.js 22.13+ is required for the bundled SQLite-backed development store. Existing development server auto-reloads backend changes.
