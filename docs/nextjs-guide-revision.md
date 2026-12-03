# Next.js App Router guide and kit revision

18 November 2026. Applied the pasted developer-experience feedback to the actual Next.js package and visual guide. The README has one main heading, a two-step business-owner section, exact App Router file tree, token/runtime instructions, shared authentication and route code, a single endpoint-readiness table and three deployment checks. Includes app/ versus src/app/ placement and complete search URL instructions for an /api/ prefix.

The kit now ships four explicit route.ts handlers and _adapter.ts, plus .env.local.example (blank token) and request.json. Node runtime and force-dynamic exports are explicit. Constant-time token verification rejects wrong credentials; correctly authorised handlers return 503 until actual data mapping is implemented. No fake success or inventory is included. The retired dynamic route.js scaffold is removed from the kit/source/portable outputs.

Visual guide: prominent matching kit/contract actions, two owner steps, endpoint-readiness table before technical code, Next.js file-tree/runtime cards, selectable shared-helper/search-handler code, clipboard controls and selectable POSIX/PowerShell curl examples. Native platform views remain separate and hide custom implementation material. API purpose remains before setup controls.

Corrected feedback assumptions to match Agentibe: only catalogue search is checked by the current connection test; offer lookup is used before handoff, while policies/knowledge support the stated answer capabilities. Missing information remains unconfirmed. New universal setup plans derive sibling lookup/policy/knowledge paths from a search URL ending in /search; the knowledge driver now honours that configured path. Existing supplier configurations are unchanged until explicitly resaved.

Verification: 311 automated tests passed. The actual TypeScript sources were stripped and executed in Node to check missing configuration, incorrect token 401 and unmapped authenticated 503 on all four routes. Tests check custom-prefix paths, single Markdown H1 outside code fences and displayed/package code consistency. A full Next.js application build/deployment and real supplier-data mapping are still required; browser visual verification remains pending.

Primary reference: https://nextjs.org/docs/app/api-reference/file-conventions/route

Users must download a fresh kit; previously downloaded/extracted ZIP copies do not update automatically.
