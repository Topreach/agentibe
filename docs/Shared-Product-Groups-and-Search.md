# Agentibe — Shared Product Groups

10 November 2026

Product suppliers now use common product-group IDs, analogous to service groups but kept separate. Examples include furniture, office furniture/chairs/desks, electronics, computers/accessories, phones, appliances, clothing/workwear, food, packaging, tools, building materials and other initial goods groups. Equivalent names such as PC peripherals and Computer accessories share a group. Unknown product types are not forced into a group.

Membership comes from source-validated product_categories claims, never service offerings, website technologies or brand names alone. A supplier can belong to several groups. Parent-group searches can include declared specialist subgroups; narrow groups do not presume every broad supplier stocks that subtype. The initial alias dictionary is English and is not an exhaustive global product taxonomy.

Buyer Product type choices apply to goods. Service type choices remain separate. Requests narrow authorized configured sources by group and location, then query supplier APIs. Offers must declare productGroupIds or have a recognizable product_type (with product-title fallback) to enter a chosen group comparison. Unrelated or unclassified offers are excluded from that selected group. Exact brand/model, specification, stock, price basis and delivery still need comparison; group membership is not product equivalence or a quality guarantee.

Connection drafts, website/account metadata and internal admin group registries retain product groups. Completed saved assessments regroup on read without another AI call. Product groups do not activate connections or bypass supplier verification. The live HTTP demo still has no configured supplier source registry, so actual search requires authorized provider APIs and accepted mappings.

New custom connector generation includes product-groups.mjs and service-groups.mjs dependencies. Previously issued starter ZIPs are historical and do not update remote supplier installations.

Verification: 106 automated tests pass. Product tests cover equivalent labels, several memberships, musical/computer keyboard separation, parent/specialist direction, matching supplier selection, exclusion of unrelated offers, preservation of distinct brands, validated setup metadata and connector dependencies. Chrome390px verified office-chair group payload, cleared product groups when switching to services, service group payload, no page errors and no horizontal overflow. No paid AI call or real supplier API search occurred during these grouping tests.
