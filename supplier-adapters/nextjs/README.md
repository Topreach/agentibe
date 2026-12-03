# Connect a Next.js App Router Website

**Business owner? Read [START-HERE.md](START-HERE.md) first.**

Read-only catalogue search and source-backed buyer answers. This is a developer starter, not a deployed API.

**Quick actions:** [View API contract](adapter-contract.json) · [Open the visual guide](http://127.0.0.1:4173/supplier/api-guide?technology=nextjs)

## For the business owner — two steps

1. Share this entire starter kit with your website developer.
2. When deployment and real-data mapping are complete, select **My API is ready** in Agentibe. Enter the deployed search URL and its dedicated token securely, confirm permissions and test a known product or service.

## For the developer — create these files

Use a Next.js App Router server deployment. Static export hosting cannot execute these handlers.

```text
app/agentibe/v2/
  _adapter.ts                 shared token validation
  search/route.ts             POST — catalogue search
  offer-lookup/route.ts       POST — live offer recheck
  policies/route.ts           GET  — sourced buying policies
  knowledge/route.ts          GET  — public company facts and FAQs
```

If the project uses `src/app/`, place the same tree there. Use either `app/` or `src/app/`, not both. Merge into the existing application; do not replace existing routes.

Every route exports:

```ts
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
```

### 1. Configure the server-only token

Generate a separate random token:

```sh
openssl rand -hex 32
```

Set `AGENTIBE_SEARCH_TOKEN` in your server/deployment secret configuration. `.env.local.example` contains only the variable name. Do not use a `NEXT_PUBLIC_` variable or share a real token in chat, screenshots, source control or the handoff brief.

### 2. Use the included authentication skeleton

`_adapter.ts` validates a configured token using a length check and `timingSafeEqual`. Each handler returns **401** for an incorrect token, or **503** until real mapping is implemented. The search handler is:

```ts
import { authorise, mappingRequired } from '../_adapter';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request): Promise<Response> {
  const denied = authorise(request);
  if (denied) return denied;
  // Replace this with validated, bounded real catalogue search.
  return mappingRequired();
}
```

Copy the shared helper too. Do not remove its authentication or change the mapping placeholder to a fake success response.

### 3. Map real data — endpoint readiness

| Endpoint | Method | Used for | Connection-test requirement |
|---|---|---|---|
| `/agentibe/v2/search` | POST | Find actual matching products/services | Required; a matching result is needed to complete catalogue setup |
| `/agentibe/v2/offer-lookup` | POST | Recheck the exact offer/variant before handoff | Needed before universal-adapter purchase/booking handoff; not checked by the current search-only test |
| `/agentibe/v2/policies` | GET | Shipping, returns, payment, warranty and service rules | Supports policy capabilities; not checked by the current search-only test |
| `/agentibe/v2/knowledge` | GET | Public addresses, contacts, hours, terms and FAQs | Optional for catalogue search; needed for source-backed business answers |

Use `adapter-contract.json` for response shapes. All facts need the prescribed source evidence and timestamps. Private order/account data needs a separate buyer-authenticated integration. Validate inputs and add request limits, timeouts and rate limits through your application and gateway.

### 4. Confirm deployment paths

The default search URL is `https://your-domain.com/agentibe/v2/search`.

If your project uses `app/api/agentibe/v2/`, the URL becomes `https://your-domain.com/api/agentibe/v2/search`. Enter that **full search URL** in Agentibe Step 2, not just the domain or API prefix. For a new universal setup, Agentibe derives sibling `offer-lookup`, `policies` and `knowledge` paths from a search path ending in `/search`. Keep all four routes under that same prefix and approved website origin. Existing configured connections need their settings saved again to adopt a changed prefix.

### 5. Run three checks

Run from the extracted kit folder. Edit the included `request.json` to match an actual published product or service.

Set `AGENTIBE_SEARCH_URL` to the complete deployed search URL and set `AGENTIBE_SEARCH_TOKEN` privately in your shell. The commands never print the token themselves; avoid verbose/debug shell tracing or sharing expanded commands.

```sh
# 1 — expect 401 when the server token is configured.
curl --include --request POST "$AGENTIBE_SEARCH_URL" --header "Authorization: Bearer invalid_token" --header "Content-Type: application/json" --data-binary "@request.json"

# 2 — expect 503 while the starter is still unmapped.
curl --include --request POST "$AGENTIBE_SEARCH_URL" --header "Authorization: Bearer $AGENTIBE_SEARCH_TOKEN" --header "Content-Type: application/json" --data-binary "@request.json"

# 3 — after real mapping, expect 200 and actual matching offers.
curl --include --request POST "$AGENTIBE_SEARCH_URL" --header "Authorization: Bearer $AGENTIBE_SEARCH_TOKEN" --header "Content-Type: application/json" --data-binary "@request.json"
```

These examples use POSIX-shell syntax. On PowerShell use `curl.exe`, `$env:AGENTIBE_SEARCH_URL` and `$env:AGENTIBE_SEARCH_TOKEN`, or use the visual guide's selectable shell examples. Verify source URLs, prices, variants, missing fields and optional image/video URLs in returned data. A 200 response with no matching offers does not complete catalogue setup.

## Purpose and permission

Agentibe uses the authorised API for read-only product/service comparisons and source-backed buyer questions about the company and buying terms. The supplier confirms the stated purpose in Agentibe; API-use permission is separate from commission acceptance. The template does not authorise payments, website changes or unrelated private-data access.

## Reference and validation status

[Official Next.js Route Handlers](https://nextjs.org/docs/app/api-reference/file-conventions/route)

Framework-specific scaffolding requires integration, build and deployment tests inside your application. Authentication and fail-closed behavior can be tested before mapping. This kit does not claim to be a completed production supplier API.


## Test from your website terminal

Your developer/server administrator can follow [TERMINAL-TEST.md](TERMINAL-TEST.md), configure the environment privately and run `node check-connection.mjs`. Resolve failures and inspect warnings, then run Agentibe Step 3 too. A test from the supplier server does not prove Agentibe can reach through your firewall/CDN.
