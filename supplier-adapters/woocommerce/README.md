# WooCommerce / WordPress store — connect the existing platform API

**Business owner? Read [START-HERE.md](START-HERE.md) first.**

Use Agentibe’s supported native catalogue connector. Do not deploy a custom Agentibe API or download backend code for this standard connection.

1. Confirm this is WooCommerce, not just a WordPress website.
2. The supported public Store API product search normally needs no administrator key.
3. Choose WooCommerce in Step 1. Test a known product. Protected or customised APIs need mapping.

## Before testing

Approve the displayed API-use permission and commission terms for this website. Use a known product published to the connected channel. A passing API catalogue test shows Connected; operator activation remains separate.

## Scope of buyer answers

Agentibe can answer from the information this platform connection returns. Missing company policies or contact details remain unconfirmed; this catalogue setup does not invent them or require a supplementary API to pass its product test.

Official documentation: https://developer.woocommerce.com/docs/apis/store-api/


## Test from your website terminal

Your developer/server administrator can follow [TERMINAL-TEST.md](TERMINAL-TEST.md), configure the environment privately and run `node check-connection.mjs`. Resolve failures and inspect warnings, then run Agentibe Step 3 too. A test from the supplier server does not prove Agentibe can reach through your firewall/CDN.
