# Agentibe — Automatic Categories and Multiple Supplier Websites

10 November 2026

## Approved behavior

Suppliers no longer select product categories in onboarding. Each submitted website is assessed independently. OpenAI detects one or more supported search profiles from source quotations: goods, vehicle, property and land. More detailed product-category labels can appear as website claims. Insufficient evidence leaves categories unresolved; the system does not silently assume goods.

One supplier can have up to three distinct website origins in this development flow. Each keeps its own URL, assessment, category evidence, connection identifier, authorization evidence and activation status. A supplier can operate, for example, a furniture site and vehicle site without directing vehicle requests to the furniture connection. Existing retrieval filters configured drivers by category; detected profiles enter disabled setup drafts and need mapping/activation acceptance before live participation.

## Detection is separate from verification

Readable website content and an AI category finding do not prove genuineness, legal identity or fulfillment reliability. Website authority, external checks and connection acceptance remain separate. The assessment can prepare provisional categories while verification is pending. No connection is activated by analysis alone.

## Account foundation

SupplierAccounts now records websites and supports adding a website, recording its assessment in a trusted integration/admin context and attaching connections to a specific website. Approval applies authority evidence to the associated website. Connection access requires that website's verified state as well as the existing active account/accepted connection checks. Reassessment invalidates that website's connection acceptance pending review, without enabling another website. Existing single-website records are treated as a primary website. No authenticated public account endpoints or automatic account registration were added.

## Interface

Supplier business details are shared across up to three website cards. Add/remove website controls preserve entered business information. Each website has its own URL and optional known product-system selection; the product-category selector is removed. Duplicate origins are rejected. Submission produces separate reports and category-specific setup guidance. No category evidence means no category-specific setup draft. Reported security threats stop setup preparation for that site.

Website cards remain in browser memory during the current page session; this onboarding form is not yet linked to durable authenticated supplier-account storage. The domain module supports those records for the future authenticated service. Ownership checks, revalidation and source permissions still apply to every website independently.

## Verification

68 automated tests pass. Added coverage for multi-profile category evidence, unknown categories, multiple websites, duplicate origins, assessment ownership and per-website activation isolation. Chrome test on a 390px viewport used three fixture assessments: goods/vehicle/land produced three separate connection IDs, no manual category selector, no horizontal overflow and no page errors. A live OpenAI check with fictional furniture text detected goods with validated source evidence. No real supplier website assessed or activated.

Restart npm start in the active project before testing, because the running server must reload the updated assessment module. Open /commerce#supply.
