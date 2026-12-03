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


Validation: 280 automated tests passed. Downloaded starter kit syntax and HTTP smoke checks verified 401 without authorisation and 503 with authorisation until real catalogue mapping exists. No supplier API was deployed or token generated.


## Purpose and API-use permission

Agentibe uses this read-only API to retrieve your products, services and business information, compare offers, and answer buyer questions about specifications, address, seller contact, payment terms, delivery, returns and buying conditions.

When configuring this website connection, the authorised supplier representative must explicitly confirm:

> I am authorised to connect this website and permit Agentibe to use its API for the buyer-assistance purposes described above. This permission does not authorise payments, website changes or access to unrelated private records.

Agentibe records this permission per website, with the wording version, account and acceptance time. It is separate from commission acceptance. Reading this guide or downloading code does not itself record consent.
