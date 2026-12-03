# Shopify Headless product retrieval fix

17 November 2026. A bounded read-only diagnostic with the existing encrypted supplier credential returned HTTP 200 and real Shopify products. All inspected products had null onlineStoreUrl values. The connector incorrectly discarded every such product, turning a working API search into zero normalized offers.

Removed that discard rule. Products without a public Online Store URL retain their API evidence source and an explicit missing purchase_page_url marker; no product-page URL is invented. Private test previews show a publication warning instead of a broken product link. Commerce handoff rejects these offers until a purchase page is available.

Official reference: https://shopify.dev/docs/api/storefront/latest/objects/product — onlineStoreUrl can be null for products not published to the Online Store channel.

Verified live after the fix: saved read-only query snowboard returned search_reachable, 14 variant offers, three previews including The Minimal Snowboard and The Complete Snowboard variants. Two of three previews included two images each. Image URL return is not proof of browser proxy rendering. Test result and notification saved; activation remains not_activated. Credentials were kept internal and never printed. No Shopify product/channel settings were modified.

267 automated regression tests passed, including Headless null-URL retrieval and published product variant link preservation. Buyer payments remain disabled.
