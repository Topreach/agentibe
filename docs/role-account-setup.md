# Agentibe role accounts

Buyer: /buy. Buyer sign-in/signup: /buyer/login. Supplier: /supply. Supplier login: /supplier/login. The old /commerce#buy and /commerce#supply links redirect to these separate workspaces. My plan is no longer a navigation destination. Buyer accounts accept personal or company email; supplier registration continues to require researched websites and a matching company email.

Email/password signup, login, logout, expiring hashed sessions, buyer history and one-search guest access work locally. Passwords require 15–128 characters at registration and use scrypt hashing. Buyer and supplier sessions use distinct HttpOnly SameSite cookies and separate stores. Email registration does not assert verified ownership: email verification and forgotten-password delivery are still pending a mail service. Do not describe this local account foundation as a completed production identity deployment.

The guest allowance applies to a browser cookie, not a unique real-world person. Its usage is persisted on the server; resetting browser cookies creates a new guest identity. Reading/clarifying the AI brief does not consume the search; a valid /api/search request does. Until suppliers are connected, a successful first search returns no connected sources and still triggers the sign-in invitation. The server rejects the next guest search. Signing in transfers that guest request into the buyer's own history. Signup does not activate supplier connections or create purchase records.

## Google sign-in

Create a Web application OAuth client in your own Google Cloud project, configure the consent screen, and register this exact local callback:

    http://127.0.0.1:4173/api/auth/google/callback

Set the following on the server in its ignored .env.local or environment; never put the client secret in public files:

    GOOGLE_CLIENT_ID=your-client-id
    GOOGLE_CLIENT_SECRET=your-client-secret
    GOOGLE_REDIRECT_URI=http://127.0.0.1:4173/api/auth/google/callback

Restart npm start. Use the same origin, http://127.0.0.1:4173, for login; localhost is a different cookie origin. For production, replace the registered callback and configuration with the HTTPS production origin. No OAuth credential was created or copied during development. /api/auth/config reveals only the configured flag. The Google button stays disabled when configuration is absent.

The implementation uses authorization code flow, PKCE, single-use cookie-bound state, nonce and server-side signature/audience/issuer/expiry verification. Supplier Google access requires a verified company Google Workspace identity and retains website/domain registration rules. Personal Gmail works for buyer accounts. Third-party Google emails without an authoritative Workspace/Gmail domain do not auto-link existing email/password accounts.

Official reference: https://developers.google.com/identity/openid-connect/openid-connect

## Local records

Buyer database: work/buyer-accounts.sqlite (override AGENTIBE_BUYER_DB). Supplier account data stays in the existing supplier stores. Runtime databases, vault keys and env credentials must not be packaged in source handoffs. Google OAuth transactions are in memory and expire after ten minutes; an application restart requires a new sign-in attempt. The installed extension still needs a configured backend/auth origin before live sign-in; the local web/mobile/companion previews use the local server.
