# Location, Delivery and Wholesale Capability Review
Version 1.0 | 9 November 2026 | STG-033 | Documentation only

## Conclusion
Documented mechanisms exist for destination-based delivery options, contextual quantity pricing and quotation workflows. They are distinct capabilities, not automatic benefits of any product-search API. Actual merchant access, configuration and allowed use remain unverified. No supplier contacted, API called, cart created or quote submitted.

## Findings and evidence
| Area | Official evidence | Design consequence and limitation |
|---|---|---|
| Supplier versus item location | S1 eBay item-location policy concerns where the item ships from and consistency of listing location | Do not substitute an item/dispatch location for the supplier business country selected in the Foreign journey. This policy is not a complete seller-country API specification |
| Destination delivery | S2 Shopify CartDeliveryGroup associates delivery options with an address | Delivery depends on cart/destination context; product search alone does not establish final delivery eligibility or total |
| Destination delivery | S3 WooCommerce Cart API documents address and shipping-rate operations | Need appropriate cart/session context and permitted operations; actual shipping methods and costs depend on store configuration |
| Wholesale pricing | S4 Shopify headless B2B documentation uses customer/company-location context for B2B prices, quantity rules and price breaks | Do not present protected/contextual wholesale terms as public pricing available to every buyer |
| Wholesale quantities | S5 Shopify quantity-pricing guide documents variant quantity rules and volume breaks | Quantity thresholds apply at relevant variant level; pack units and buyer eligibility still need mapping |
| Supplier quotations | S6 BigCommerce B2B quote APIs cover buyer quote requests, quote information, in-quote messages and checkout progression | A concrete RFQ mechanism exists on that product; B2B setup, buyer permissions and merchant authorization are prerequisites, not universal store features |

## Routing and location evidence design
Confirmed rules remain: Local matches buyer and supplier in the same location; Foreign uses buyer-selected supplier country. Buyer location can be detected and delivery edited. Collect seller legal/business country, branch location, dispatch location and destination coverage separately with source, date and verification status.

A selected-country result needs evidence of supplier country, not merely marketplace domain, currency, warehouse country or product origin. If unavailable, mark the classification unverified and do not represent a strict country filter as satisfied. Collect authoritative supplier profile/registration evidence during onboarding; website addresses are evidence candidates, not automatic verification. Exact local boundary and branch handling remain open.

## Proposed delivery quote flow
1. Search with destination area and show known/unknown delivery terms.
2. Explain when a supplier needs a cart/session or more address information for a quote.
3. Before sharing personal data or preparing/changing a supplier cart, show the exact intended operation and obtain buyer approval under the existing rule.
4. Retrieve supported delivery options, preserving destination, items, quantities, price basis, exclusions and retrieval/expiry time.
5. Show quote failure or unknown charges explicitly. Reconfirm material changes before subsequent actions.

Important dependency: full shipping comparison may require a supplier-side cart write. Do not silently perform that write during comparison or mistake the quote for a purchase. A private platform order draft can still be prepared without writing to the supplier.

## Proposed wholesale/RFQ flow
Collect purchase mode, product/variant, quantity/unit and destination. Determine whether public quantity terms, authenticated buyer terms or a negotiated quote applies. For authenticated B2B, use only the buyer's authorized company context; never reuse one company's prices for another.

If terms are missing, prepare a supplier-specific quote request with item, quantity, destination and needed terms. Buyer reviews recipient, contents and shared data before submission. Record submission, acknowledgement and response separately. Preserve quote currency, units, MOQ, delivery terms, expiry, exclusions and buyer/company context. A quote response is not order acceptance or payment.

## Remaining gaps and next stage
No universal location source, worldwide delivery service, wholesale API or RFQ endpoint has been established. Seller-country evidence, exact merchant permissions, quantity terms, destination rates and quote availability still require supplier-specific confirmation. Salla, Lazada, Mercado Libre and Alibaba gaps from the global matrix remain open; these findings do not fill them.

Next: define the supplier capability profile and acceptance criteria for location, delivery quotation and wholesale/RFQ, including buyer context and approval dependencies. Fold this stage into later consolidated feasibility revision; PDF remains v1.8.

## Source register
Official publisher documentation checked 9 November 2026; desk research, no live tests.
- S1 [eBay item location policy](https://www.ebay.com/help/policies/listing-policies/item-location-policy?id=4244).
- S2 [Shopify CartDeliveryGroup](https://shopify.dev/docs/api/storefront/latest/objects/cartdeliverygroup).
- S3 [WooCommerce Cart API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/cart/).
- S4 [Shopify headless B2B](https://shopify.dev/docs/storefronts/headless/bring-your-own-stack/b2b).
- S5 [Shopify quantity rules and volume pricing](https://help.shopify.com/en/manual/b2b/catalogs/quantity-pricing).
- S6 [BigCommerce B2B Quotes](https://docs.bigcommerce.com/developer/api-reference/rest/b2b/storefront/request-for-quote).

Revision 1.0: documented mechanisms, context limits and proposed approval-aware flows. Research interpretation is distinct from direct user requirements and verified implementation.
