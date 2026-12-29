# Agentibe

### Your AI global market hub for goods and services.

Agentibe is an AI-powered, two-sided commerce network that connects buyers and suppliers globally.

**[Visit Agentibe →](https://agentibe.com)**

## Agentibe Buyer Bot

Tell Agentibe what you need—in your own words, with a picture or by voice where supported. Include your budget, quantity, quality requirements and delivery preferences.

- Find local suppliers or choose a supplier country.
- Compare connected supplier offers by price, specifications, delivery information and service scope.
- Ask questions about products, services and supplier terms.
- Review your buying plan, contact the supplier and pay directly on the supplier’s website.

## Agentibe Seller Bot

Make your products and services discoverable when buyers need them. Connect your supported website catalogue so Agentibe can retrieve current offers and help buyers understand your business.

- Reach relevant buyers locally and across borders.
- Receive buyer enquiries and respond from your supplier dashboard.
- Manage website connections, sales, commission records and buyer reviews.
- Get optional AI business advice based on your Agentibe activity.

**Free to join. Supplier commission applies to verified, attributed sales under the agreed terms.**

## How it works

**Buyer expresses demand → Agentibe understands, searches, compares and helps plan → Supplier provides the offer and fulfils the purchase.**

You review and confirm the next step. Supplier information and availability depend on the connected sources.

## Get Agentibe

**[Open Agentibe](https://agentibe.com)** to start buying or introduce your business.

Use the website on your phone or laptop. Where supported, choose **Add Agentibe to your device** for quick access.

For engineering verification, platform release artifacts and remaining launch gates, see the [current release register](docs/launch-implementation-2026-12-29.md).

The homepage Buyer Bot preview is captured from the actual anonymous `/buy` route. After buyer-interface changes, regenerate it with `npm run preview:buyer:capture` (install the mobile browser-test dependencies first; set `AGENTIBE_BROWSER_CHANNEL=msedge` to use local Edge). The source-fingerprint check prevents publishing a preview from an older interface. Interactive examples open the real Buyer Bot rather than a separate demo application.
