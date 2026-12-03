# Public website technology identification — verification stage

17 November 2026. Implemented a separate public-signal identification stage in Websites & APIs. Select a website, authorise the read-only public check and click Identify website. Reports are saved independently per website and include catalogue-platform candidate, heuristic confidence, evidence sources, visible frontend hints, page access limitations and check time. Identification does not choose or alter a connector, credential, commission agreement, saved health test or activation state.

Technique: inspect bounded HTML and headers from the submitted public HTTPS page and at most two linked same-origin catalogue/service pages. Detect specific Shopify, WooCommerce, BigCommerce and Adobe Commerce/Magento signatures. Identify visible Next.js, Nuxt/Vue, Angular and React hints separately. Generic WordPress or Cloudflare evidence does not establish a commerce backend. Structured Product/Service data is labelled website-declared. Private server languages, databases and hidden service systems may remain unknown. Conflicting strong platform signals return unknown. Repeated weak evidence does not inflate confidence. No API enumeration, credential use, browser-script execution, full crawling, LLM request or connection test occurs.

Network controls reuse DNS-pinned public-address validation, bounded payloads, HTTPS-only origins, redirect rejection and a 12-second overall deadline. The authenticated account endpoint checks site ownership, explicit consent, same-origin JSON requests and rate/concurrency limits. Blocked pages, challenges, timeouts and redirects are reported without bypassing them. An unknown result is a valid outcome requiring supplier/developer clarification.

Live verification on the registered websites:
- resultscaleai.com: homepage and /services read; Next.js signals observed; catalogue backend undetermined.
- agentibe-sandbox.myshopify.com: Shopify hostname identified; public page access denied, explicitly recorded as limited.
- Saved setup fingerprints/configurations remained unchanged on both sites.

Verification includes detector fixtures for Shopify/WooCommerce/BigCommerce/Magento, frontend separation, prose false positives, conflicting evidence, structured data, blocked/unknown sites, network bounds and authenticated persistence without invalidating a connection. 278 automated tests passed. Other platforms remain fixture-tested rather than live-verified. Browser visual inspection remains pending.

Next research stage: assemble authorised public examples per platform and score correct detections, unknowns, false positives and latency before modifying the connection workflow.

Primary references:
- https://developer.woocommerce.com/docs/apis/store-api/ — public catalogue API identity and scope.
- https://shopify.dev/changelog/posts/updates-to-theme-information-access-in-shopify — Shopify storefront theme signals.
