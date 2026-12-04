# Supplier-site referral integration — development package

This package keeps checkout/payment on your website. It contains a Node.js server helper, an optional browser fallback and a language-independent HTTP protocol. It is not a ready-made Shopify app or WooCommerce plugin. The browser fallback alone cannot produce payable commission.

## Installation and persistence

1. Agentibe's authorised operator provisions a dedicated reporting integration for your website. Keep the signing secret on your server only. It is distinct from search API credentials and is encrypted in Agentibe's local vault.
2. Choose/accept the attribution window and conflict policy. The helpers require an explicit 1–30-day window and do not supply business defaults. Apply your existing consent/preferences before capture.
3. On an HTTPS landing request, call `captureReferral(request,response,{consent:true,windowDays:YOUR_ACCEPTED_WINDOW})`. It validates `agentibe_ref` and stores a host-only, Secure, HttpOnly, SameSite=Lax cookie. Mount it on your actual merchant HTTPS server; Node behind a trusted HTTPS gateway can also set that cookie.
4. Carry the token into the server-side cart and immutable order metadata using `referenceFromRequest` / `attachReferralToOrder`. A browser cookie alone does not cross to another checkout domain. Existing conflicting order references are rejected; implement the accepted attribution policy rather than silently overwriting them.
5. Send a stable `referral.captured` event after your server has saved the cart/order reference. This acknowledges capture, not purchase or eligibility.

## Authenticated order reporting

Only your server's trusted paid/refund hook should create `sale.paid` or `sale.refunded` reports. Do not use a page load, customer-supplied amount or merely fulfilled/completed status as payment evidence. Map your actual platform event/status and eligible amounts. Preserve the event ID across retries; use distinct IDs for payment and refund transactions.

`createMerchantEventSender` signs the exact UTF-8 JSON body using HMAC-SHA256 over `timestamp + '.' + body`, with headers `X-Agentibe-Timestamp` (Unix seconds) and `X-Agentibe-Signature` (hex). The endpoint is `POST /api/attribution/merchant/{integrationId}`. Responses acknowledge a queued report; they do not mean that commission was collected. Timestamp tolerance is five minutes. The helper performs up to three bounded attempts for transient/network failures; production merchant backends still need a durable outbox/retry queue, secret rotation and monitoring.

Example paid report (illustrative only):

```json
{"eventId":"paid:stable-event-id","type":"sale.paid","reference":"64-hex-agentibe-ref","orderId":"merchant-order-id","transactionId":"gateway-transaction-id","currency":"USD","totalMinor":11000,"eligibleMinor":10000,"lines":[{"productId":"selected-product-id","quantity":1}]}
```

The sample placeholder reference is not a valid token. Amounts are currency minor units, with eligible goods/service subtotal after discounts excluding separately stated tax/shipping/customs. Current referral ingress supports one selected offer line per referral. Do not report a mixed basket as though every line was referred. Include the correct selected variant/quantity and reconcile to the real paid record. Quote-based services, deposits and cumulative milestones need additional agreed mappings before activation.

Refund report fields: stable event ID, `sale.refunded`, original reference, order ID, refund transaction ID, `eligibleRefundMinor`, and purchased-line `lineRefunds` where the accepted agreement uses category rates.

Reports are stored encrypted and await authoritative order confirmation. A configured server-side order verifier, or an authorised operator using actual source evidence, must confirm the values before commission accrues. A merchant signature authenticates the sender; it does not replace checking paid state, merchant identity, transaction IDs and amounts. Duplicate events cannot create duplicate accrual; mismatched payload reuse is rejected. Refunds reverse original rates.

## Browser fallback

Host `agentibe-referral.js` on your own website and invoke `AgentibeAttribution.capture` only after applicable consent/preferences, with the accepted window. This uses a separate JS-readable hint cookie, not the server's HttpOnly cookie. On your confirmation page, call `reportCandidate({agentibeOrigin,integrationId,orderId})`. Do not put signing secrets, card data or buyer details in this script. Agentibe checks the configured merchant Origin and queues an unverified order reference. A forged/replayed browser candidate cannot accrue commission. An authoritative backend/order lookup or operator reconciliation is still required.

## Commercial policy

The buyer pays you directly. Agentibe's supplier billing terms and commission agreement must be configured and accepted separately. No automatic charges, funds splitting or supplier payouts are enabled by these helpers. Existing read-only pilots cannot issue Agentibe financial handoffs. Provisioning a reporting secret does not override the operator publication, agreement or billing gates.

## Order confirmation and completed purchases

Agentibe private admin now includes Sale confirmation: reporting setup, native Shopify Admin/WooCommerce paid-order readers, an approved same-origin confirmation endpoint, review holds and explicit commercial activation. See `order-confirmation-guide.md` for configuration, schema and boundaries.

Use `order.fulfilled` only for an actual completed delivery/service event, with stable `eventId`, original `reference`, `orderId` and an actual completion `transactionId`. The report remains unconfirmed until its completion evidence is checked. A checked fulfilment unlocks the owning buyer's review; it creates no additional commission.
