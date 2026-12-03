# Agentibe — Shared Service Groups and Search Routing

10 November 2026

## Behavior

Suppliers offering the same service share stable service-group IDs. For example, Mobile application development and Mobile app development map to mobile_app_development. Suppliers can appear in multiple groups when their validated service-offering claims support each group. Technology-stack fields never create membership.

The initial catalogue covers software/mobile/web/application/plugin development, AI/chatbot development, cybersecurity, hosting, data services/analytics/feeds, IT support, design, marketing, logistics, consulting, training, repairs, accounting, legal, cleaning and construction. Unmapped offerings remain available for category review; no universal automatic semantic coverage is claimed. Alias matching is initially English and applied to the AI's service-offering values, with original source quotations retained.

## Buyer requests

Services now exposes a Service type selector. A selected group narrows authorized configured supplier connections using serviceGroupIds, then applies the existing country/local-area scope and per-search budget. A broader parent request can match specialist descendants; a narrow request does not assume every general supplier provides that specialty. Web design and web development remain separate; web application development belongs under web development. If no service group is selected, the existing service-category/location search remains available.

The group is confirmed through the request form rather than silently inferred from arbitrary query keywords, which could include exclusions. Each supplier API still receives the buyer's query. Returned offers must declare serviceGroupIds or a recognizable supplier-provided service_type to enter a selected-group comparison; unrelated and unclassified offers are excluded from that comparison. Price basis and currency comparisons retain the existing separation.

## Supplier records and activation

Website assessment produces shared groups from source-validated service_categories claims. Saved completed assessments can be regrouped from their existing claims on read without another paid AI request. Connection drafts retain group IDs, and internal account records retain website-specific group evidence. The admin domain service can list grouped supplier websites with its existing authorization boundary. Classification is provisional until website/connection acceptance; no verification badge is awarded by grouping.

Only configured, authorized connections participate in the search engine. Group membership does not bypass account or website activation checks. The current HTTP demo still has no live supplier registry configured, so a selected group can correctly return no connected sources. Authenticated production activation and registry wiring remain unfinished.

New generated custom connector templates include the shared grouping module required by the comparison engine. Historical starter ZIPs are not upgraded remote installations.

## Verification

100 automated tests pass. New tests cover equivalent names, multiple memberships, technology exclusion, parent/specialist direction, relevant supplier selection, unrelated offer exclusion, group metadata in drafts and generated connector dependencies. A fixture search called two matching mobile-app providers and excluded hosting-only, inactive and foreign providers. Chrome390px verified service-group request payload, supplier group display, no horizontal overflow and no page errors. No paid AI call or real supplier search was made during these grouping tests.
