# PHP / Laravel — Agentibe connection

**Business owner? Read [START-HERE.md](START-HERE.md) first.**

Language-specific developer scaffold; real-data mapping and framework deployment tests required.



Register this route file through your Laravel API route configuration. Add services.agentibe.search_token from the environment to server config. Account for the /api prefix; expose the three canonical contract paths through approved routing or reverse-proxy configuration.

# Connect your website to Agentibe

## Who provides the API?

For Shopify and other supported platforms, use the platform's existing authorised catalogue API.

For a custom website, your website developer provides a compatible search endpoint. Agentibe supplies the contract and a starter template. Agentibe cannot create a working search API from your public URL alone or install code on your server without access and authorisation.

## If you do not have an API

1. Download the API starter kit and send it to your website developer.
2. Ask the developer to map your real products or services to the included adapter contract. The template intentionally returns an error until that mapping is implemented; it contains no sample inventory presented as live data.
3. Deploy behind your website's HTTPS server. The default paths are POST /agentibe/v2/search, POST /agentibe/v2/offer-lookup and GET /agentibe/v2/policies. For Next.js the developer can implement equivalent server Route Handlers instead of running the included standalone Node server. Java, PHP, Python and other backends can implement the same JSON contract in their own language.
4. Your developer generates a separate, random search-only token (at least 32 random bytes), stores it securely on your server and supplies it to you privately. It is not your OpenAI key, website password or another store's token. Do not commit the token to code or send it through chat.
5. Return to Agentibe. Select “My API is ready”, enter the deployed endpoint and its dedicated token, accept the displayed terms, save and run a known-item test.

## If you already have an API

Ask your developer for the endpoint, authentication method and documentation. An arbitrary existing API may need mapping to the Agentibe contract. Only select “My API is ready” once the mapping and dedicated read-only credential exist. Endpoint and credential validation occur during the connection test, not during website identification.

## What Agentibe provides

- Public website identification evidence.
- An adapter contract and example JSON.
- A Node.js starter template for a developer to adapt, not a deployed API.
- Secure storage for the supplied token and a read-only connection test.

Your developer remains responsible for real catalogue mapping, authorisation, source evidence, HTTPS deployment, endpoint protection, rate limits and operation of the supplier API. A guessed endpoint address is not proof that an API exists.


## Deployment checks

Implement search, offer lookup and policy responses from adapter-contract.json. Add request/body limits, timeouts, input validation and rate limits in your application/gateway. Use the same dedicated token on your server and in Agentibe. No write, checkout or admin permission is required. Test 401 for missing/wrong tokens, 503 before mapping, then validate actual catalogue results. No credentials or sample offers are included.

Official reference: https://laravel.com/docs/routing


## Answer buyer questions about your business

Implement GET /agentibe/v2/knowledge with the same dedicated adapter token. Return your public company details, addresses/service areas, contact channels, business hours, buying conditions, delivery/returns/payment/warranty/service terms and FAQs as information entries in adapter-contract.json. Include a source URL on your website and current retrieval time for each fact; optionally set valid_until. Do not expose private customer data, account records or credentials. Unknown facts must be omitted. Private order support requires a separate buyer-authenticated integration. Never return a fabricated answer.

This is read-only information access. Sending enquiries, calling/emailing a seller, booking or buying are separate buyer-approved actions. Product availability and delivery quotes still require live product/destination-specific evidence. General policies do not establish that a particular purchase qualifies. Native platform catalogue access alone does not supply this custom knowledge endpoint; a separately authorised supplementary adapter is needed.


## Purpose and API-use permission

Agentibe uses this read-only API to retrieve your products, services and business information, compare offers, and answer buyer questions about specifications, address, seller contact, payment terms, delivery, returns and buying conditions.

When configuring this website connection, the authorised supplier representative must explicitly confirm:

> I am authorised to connect this website and permit Agentibe to use its API for the buyer-assistance purposes described above. This permission does not authorise payments, website changes or access to unrelated private records.

Agentibe records this permission per website, with the wording version, account and acceptance time. It is separate from commission acceptance. Reading this guide or downloading code does not itself record consent.


## Test from your website terminal

Your developer/server administrator can follow [TERMINAL-TEST.md](TERMINAL-TEST.md), configure the environment privately and run `node check-connection.mjs`. Resolve failures and inspect warnings, then run Agentibe Step 3 too. A test from the supplier server does not prove Agentibe can reach through your firewall/CDN.
