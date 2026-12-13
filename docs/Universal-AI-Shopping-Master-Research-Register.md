# Universal AI Shopping Platform — Living Master Research Register

Version: 0.59 · Updated: 13 December 2026 (Asia/Bahrain)





## Expo Go account matching correction - version 0.59

STG-065 | 13 December 2026. REV-059.
SRC-140: User reports QR opens Expo Go but produces an error after the separate-app adjustment. Both development-server logs explicitly report signed-in Expo Go versus signed-out Expo CLI identity mismatch.
DEC-068: Supersede REV-058's offline CLI workaround. Preserve normal Expo authentication and require matching Expo Go/CLI accounts. Do not force anonymous/offline manifests or change stored credentials.
REV-059: Remove forced EXPO_OFFLINE from the launcher and --offline from both workspace start commands. Restart independent Buyer/Seller servers on 8087/8088 using the existing CLI login.
FIND-059: Both LAN manifest endpoints return HTTP 200, correct role and the matching phone/CLI username. Four role/navigation tests pass. The absence of a username in a manifest was not proof that Expo Go would accept it; the earlier no-account claim is corrected. Physical iPhone retry remains user-verified.


## Separate Buyer Bot and Seller Bot iPhone projects - version 0.58

STG-064 | 13 December 2026. REV-058.
SRC-139: User clarifies the iPhone applications must be separate like Android: Buyer Bot and Seller Bot.
DEC-067: Supersede the combined Expo preview from REV-057. Keep two independent Expo project definitions with fixed roles, separate names, icons, slugs, schemes, preview bundle identifiers, entry points and servers. Reuse shared implementation code without exposing a role switch. Native Capacitor Buyer/Seller projects retain their distinct production identities.
REV-058: Remove the combined root Expo entry/config and tabs; block navigation into the opposite role. Buyer runs on 8087, Seller on 8088. Local Expo CLI mode avoids requiring the laptop's account on the iPhone without changing its stored credentials.
FIND-058: Four policy/identity tests pass; both projects pass dependency compatibility checks and independent iOS JavaScript export. Both running manifests report correct role-specific identity without a developer-account requirement. npm audit reports zero known vulnerabilities. Physical-device and signed native release validation remain separate.
Evidence and setup: [separate iPhone projects](../expo-preview/README.md). Expo Go continues to host previews; it does not install two standalone signed apps or provide separate OS storage containers.


## iPhone preview and Chrome/Firefox companions - version 0.57

STG-063 | 13 December 2026. REV-057.
SRC-138: User requests Expo Go iPhone testing plus Chrome and Firefox applications, and confirms a physical iPhone can use Expo Go.
DEC-066: Preserve existing Capacitor native projects. Add an isolated Expo SDK 58 WebView test harness for hosted Buyer/Seller interfaces; do not claim Expo Go runs the existing native plugins or produces a signed App Store app.
REV-057: Add browser-specific Buyer/Seller extension packages and PostgreSQL-backed seller device pairing/alerts. Firefox installation origins and stable add-on IDs are separate. Tokens remain read-only, revocable, hashed in server storage and scoped to their supplier. Fix stale-response disconnect races and default extensions to the production origin.
FIND-057: Expo iOS JavaScript export, dependency compatibility and two policy tests pass; audit reports zero known vulnerabilities. Both Firefox packages lint clean and install in temporary Firefox profiles. Actual Chrome popup/handoff checks pass. Application regression: 644 pass, four existing PHP skips; targeted PostgreSQL suites: 19 pass. Physical iPhone, native permissions/push/sign-in and store signing/publication remain separate validation gates.
Evidence and setup: [Expo preview](../expo-preview/README.md), [browser extensions](browser-extensions-chrome-firefox-2026-12-13.md). No production deployment, store submission, live seller message or payment was performed.


## Seller connections and buyer search review - version 0.56

STG-062 | 13 December 2026. REV-056.
SRC-136: User requests renewed review of easy seller connection across website technologies, buyer search, receiving structure, result presentation and million-scale workload.
SRC-137: Current source inspection, isolated PostgreSQL integration tests, browser result-renderer checks and one-million-record routing benchmark; full evidence and current official platform sources in [connection review](seller-buyer-connection-review-2026-12-13.md).
DEC-065: Retain API-first, per-website-isolated connections and bounded federated search. Website framework detection does not establish catalogue schema or authorisation. Custom-framework scaffolds are not universally automatic no-code connectors.
FIND-056: One million synthetic registry records yielded p95 4.69 ms across 200 lookups; this excludes supplier APIs, AI and complete HTTP throughput. Current shared search and AI admission limits remain materially below million-request concurrency. Mixed-load target and real supplier validation remain open.
REV-056: Corrected per-offer unsupported requirement propagation, five-result truncation disclosure, failed/empty result presentation and snapshot freshness/availability evidence. No public deployment or external provider calls were performed. Earlier sections below remain historical; this entry does not claim a full consolidation of every intervening development stage.
Q-056: Complete maintained no-code connectors beyond supported native/plugin families; resolve query-budget mismatch, geographic routing, shortlist fairness, context-preserving handoff and end-to-end production capacity. Prioritised release gates are recorded in the linked review.


## Product-led homepage reference and refinement — version 0.55

STG-061 | 10 November 2026.
SRC-134: User requests looking at Grammarly's website as the expected showcase approach, then instructs continuation.
SRC-135: https://www.grammarly.com/ reviewed 10 November 2026; product/platform navigation, prominent conversion action and product demonstrations inform structure only.
REV-055: Workspace v0.9.0 adds centered hero, direct development extension CTA, product/platform dropdown navigation and interactive demand/compare/plan demo. Original Agentibe content; no copied assets, customer statistics or security claims. Existing 51 tests pass; syntax, ID uniqueness and ARIA targets checked. No new visual browser verification claimed.

## Professional public showcase and platform distribution — version 0.54

STG-060 | 10 November 2026.
SRC-133: User clarifies that the browser website is a professional showcase explaining the application and linking to laptop/plugin, browser extension, Android and App Store versions.
DEC-064: Separate public marketing website at / from the application workspace at /commerce. Retain purpose-built device surfaces and truthful distribution status.
REV-054: Workspace v0.8.0 adds original responsive showcase HTML/CSS with product illustration, core journey, buyer/supplier value and platform download section. Extension development ZIP is a real local download; unbuilt desktop/Android/iOS releases are disabled and marked coming soon. 51 automated tests pass. Browser visual appearance not certified; no native release or app-store publication claimed.

## Separate phone, companion and extension displays — version 0.53

STG-059 | 10 November 2026.
SRC-132: User requests correct separate phone, plugin and browser-extension displays.
DEC-063: Interpret plugin as the previously requested laptop companion. Each surface gets its own layout/entry point while sharing buyer/supplier services.
REV-053: Workspace v0.7.0 adds /mobile, /companion, /extension-preview and /display-checks; phone bottom navigation and compact companion/popup layouts. PWA entry/cache and extension assets refreshed. 50 tests pass. Chrome browser verification attempts timed out, so visual readiness/installation is unverified. No native phone binary, OS companion integration or live production services claimed. Details in [Display Surfaces](Agentibe-VSCode/docs/Display-Surfaces.md).

## Unified application interface and development endpoints — version 0.52

STG-058 | 10 November 2026.
SRC-131: User requests continuing application development directly in VS Code.
REV-052: Agentibe-VSCode v0.6.0 now launches the responsive editable interface by default. Added bounded same-origin search/setup endpoints, explicit sample comparison, session order plan, extension package and installable web shell. All 49 automated checks pass; frontend syntax valid. Browser rendering/extension installation not inspected. No live drivers configured in HTTP search; admin authentication, full localization, native apps, durable buyer storage and payment operations remain unimplemented. No live supplier or paid AI request made.

## Product renamed Agentibe — version 0.51

STG-057 | 10 November 2026.
SRC-130: User explicitly changes the product name from Agentify to Agentibe, following selection of agentibe.com.
DEC-062: Agentibe is the current product brand. agentibe.com is the selected domain; registration/ownership has not been verified. Previous brand references in historical research remain historical.
REV-051: Created Agentibe-VSCode project with renamed visible branding, workspace and documentation, preserving original project. Internal lowercase protocol/storage identifiers remain for compatibility. Work-in-progress responsive app files are included but not the default route; production completion is not claimed.

## VS Code combined project handoff — version 0.50

STG-056 | 9 November 2026.
SRC-128: User requests combining the application into a project they can move to VS Code.
SRC-129: [VS Code workspace README](Agentify-VSCode/README.md), standalone previews, backend source/tests, design sources, specifications and workspace settings; credential-free ZIP.
DEC-061: Package all current work in one portable development project with a localhost-only launcher. Shared packaging does not imply the simulated interfaces are connected to backend services or production admin authentication.
REV-050: Archived v0.49; created workspace v0.5.0, standalone buyer/supplier and admin exports and root npm commands. Fixed relocated environment/test paths. All 45 automated checks pass (44 backend and one direct preview-handler test). Network localhost test was blocked by environment EACCES; browser layout not inspected. No credentials copied, services connected, deployment or money movement. Original project preserved.

## Supplier commission payer confirmed — version 0.49

STG-055 | 9 November 2026.
SRC-127: User explicitly confirms “Supplier pays.”
DEC-060: Suppliers pay Agentify’s commission; buyers are not charged that platform commission. Existing supplier agreement ledger aligns with the confirmed payer.
OPEN-FINANCE-001 update: Fee payer resolved. Rate/basis, billing trigger, collection route, company entity, provider and payout markets remain open.
REV-049: Archived v0.48; finance specification v1.1, supplier oversight notes and admin preview updated. No fee activated, collection performed or withdrawal initiated. Earlier payer uncertainty is retained below as historical research.

## Admin configuration and platform withdrawals — version 0.48

STG-054 | 9 November 2026.
SRC-125: User requests necessary admin settings including Google/SMTP, visibility of user-paid commission and admin withdrawal of earnings.
SRC-126: [Admin Configuration and Finance v1.0](Agentify-Admin-Configuration-and-Finance.md); official Google setup and Stripe balance/payout guidance reviewed as mechanisms, not a provider decision.
REQ-ADMIN-002: Private restricted settings, commission collection/settlement reporting and company payout workflow.
DEC-059: Withdraw only reconciled available platform earnings through a connected provider into a verified company destination; accrued commission alone is insufficient. Keep supplier proceeds separate.
OPEN-FINANCE-001: Confirm fee payer (supplier/buyer/both), rate/basis, collection route, company entity, payment provider and payout markets. Clarification requested; no buyer fee assumed.
REV-048: Archived v0.47; expanded design and admin preview with Settings/Withdrawals, unconfigured service states and blocked withdrawal feedback. Script syntax checked. No real credentials, email, fund collection, bank connection or payout. Real finance and configuration services remain unimplemented.

## Supplier-specific reviews before payment — version 0.47

STG-053 | 9 November 2026.
SRC-124: User requires separate reviews for every supplier, visible to buyers before payment.
REQ-REVIEW-001: Guest and signed-in buyers can inspect the selected supplier's review history in comparison/profile and before payment or checkout handoff; multi-supplier orders retain separate histories.
DEC-058: Publish supplier-specific summaries; no cross-supplier rating merge, invented rating or product/service rating conflation. No reviews means no rating.
REV-047: Archived v0.46; updated buyer account/review specification. Added internal published-only public review summary with no private structured purchase identifiers; 44 automated tests pass. Public UI, sorting/pagination and checkout integration remain unbuilt. Existing visual prototypes unchanged.

## Private admin workspace — version 0.46

STG-052 | 9 November 2026.
SRC-122: User requests a private admin section to monitor platform activity and supplier lists.
SRC-123: [Private Admin Workspace Design v1.0](Agentify-Private-Admin-Workspace-Design.md) and independent interactive design preview with fictional records.
REQ-ADMIN-001: Provide a staff-only workspace covering suppliers, transactions, commissions, reviews, support/cases, search connections and audit history.
DEC-057: Separate admin entry and invite-only staff access; production privacy requires server authentication and permissions, not a hidden URL. Staff roles follow least privilege.
PROP-069: Searchable supplier directory and account detail, evidence-based queries, reviewable suspension/removal, currency-separated commission records and source-backed monitoring.
REV-046: Archived v0.45. Created admin design specification and interactive sample preview. Script syntax checked; browser rendering not inspected. No production admin authentication, live data, outgoing query or account mutation implemented. Existing buyer/supplier prototype and feasibility PDF unchanged.

## Guest buyers, optional Google sign-in and completion reviews — version 0.45

STG-051 | 9 November 2026.
SRC-120: User requests optional Google registration/sign-in, guest searching, buyer transaction records and company support, with reviews after completed transactions.
SRC-121: [Buyer Accounts, Guest Access and Reviews](Agentify-Buyer-Accounts-Guest-Access-and-Reviews.md); Google Identity Services overview and integration guidance checked 9 November 2026.
REQ-BUYER-ACCOUNT-001: Guest search remains available; optional consent-based Google sign-in enables saved account records and verified order-linked support/reviews.
DEC-055: Automatically invite a review after verified completion; never automatically register without consent or publish a review. Sign-in is separate from transaction/action approval.
DEC-056: Account ownership alone cannot claim guest orders; require secure purchase ownership verification. Help and complaints remain available before completion.
REV-045: Archived v0.44. Internal review method now rejects pre-fulfillment reviews; existing account test expanded and all 43 tests pass. Google authentication, buyer account UI/storage, support intake, guest order recovery and notification delivery remain specified, not deployed. Visual prototype and feasibility PDF unchanged.

## Supplier-controlled setup and account oversight — version 0.44

STG-050 | 9 November 2026 | User-directed development.
SRC-118: User prefers guiding suppliers to generate/control their API and register it in Agentify; requires individual supplier records, sold products, commissions, reviews, admin queries and removal for nonfulfillment.
SRC-119: [Supplier Accounts and Oversight v1.0](Agentify-Supplier-Accounts-and-Oversight.md), internal account module and 11 account tests in retrieval foundation v0.4.0.
REQ-SUPPLIER-ACCOUNT-001: Each supplier has an account with business details, owned connections, attributable sales, commission records, purchase-linked reviews, fulfillment evidence and admin case history.
DEC-053: Guided supplier-controlled connection setup is preferred; an existing authorized API remains available. Account activation and accepted connections gate subsequent searches.
DEC-054: A referral/enquiry is not a verified sale; record source-backed payment and Agentify attribution separately from fulfillment. Commission uses recorded agreement snapshots with append-only refund adjustments, not invented universal fees.
PROP-068: Internal supplier/admin/integration/buyer access boundaries, moderation, documented queries and response/resolution workflow; suspension/removal preserves history. These boundaries require actual server authentication and verified event ingress before use with untrusted clients.
FIND-048: A search API alone cannot prove payment or fulfillment. Evidence references and trusted actors in the current module do not independently establish authenticity. Signed event verification, payment reconciliation and operational monitoring remain required.
REV-044: Archived v0.43; retrieval foundation advanced to v0.4.0. All 43 automated tests pass. Account persistence is development-only single-process JSON. No live suppliers, sales, commissions, reviews, outbound queries or public deployment. Authenticated account/admin screens and production database remain unbuilt. Feasibility PDF remains v1.9; visual prototype unchanged.

## Supplier-guided API access and connector generation — version 0.43

STG-049 | 9 November 2026 | User-directed implementation.
SRC-115: User specifies that after product-system identification Agentify should request an existing search API or generate/provide setup guidance, attach it to the supplier account and use granted access for live buyer-driven searches.
SRC-116: [Supplier API Setup Guide v1.0](Agentify-Supplier-API-Setup-Guide.md), setup module/CLI and [credential-free connector starter](Agentify-Seller-Connector-Starter.zip).
SRC-117: Shopify Headless management/Storefront and WooCommerce authentication/Store API docs checked 9 November 2026.
REQ-CONNECT-001: Offer existing API versus guided connector/setup route; retain account ownership, read-only permission, source validation, preview and activation gates.
DEC-052: Agentify may generate code/configuration/instructions. Supplier installation or platform authorization is necessary to create working remote access; URL submission alone never creates it.
FIND-047: Public WooCommerce Store search needs no token; protected REST key/app flows differ and are not the implemented public driver. Shopify private Storefront access must use the proper platform-issued token.
PROP-067: Account-linked disabled drafts, endpoint metadata, platform instructions and a custom Node starter generator. Authenticated ownership, automatic detection, credential intake, persistence and activation services remain future work.
REV-043: archived register v0.42; advanced retrieval project to v0.3.0. 32 automated tests pass, generated 8-file starter and verified server/handler syntax plus credential-free archive. No remote API installation, supplier key provisioning, account activation or live supplier search performed. Other-language generation packages not claimed. Feasibility PDF remains v1.9.

## Seller API driver development — version 0.42

STG-048 | 9 November 2026 | User-authorized connection development.
SRC-112: User requests development of seller API/product-search connections, reiterating support for Java, React, Node.js, Angular, Vue, Next.js and varied ecommerce systems rather than selecting a single first website.
SRC-113: [Seller Connections v0.2.0](agentify-retrieval/SELLER-CONNECTIONS.md), source modules, disabled registry examples, reviewed search example and connector tests.
SRC-114: Official WooCommerce Products, Shopify Storefront/search/ProductVariant references rechecked 9 November 2026. Mechanisms only; no merchant participation/access established.
DEC-051: Implement shared server-side connection contract plus product-system adapters; a frontend framework does not determine supplier compatibility. Continue generic connection development without an exclusive supplier/country prerequisite.
PROP-066: WooCommerce read-only search, Shopify variant search with private token reference, standard custom JSON search and optional Node seller bridge. Other server languages can implement the contract; no automatic all-site installer or Java SDK is claimed.
FIND-046: Product parent/variant prices, minor units, sale availability versus stock, media rights and unimplemented filters need explicit handling. Transport failures remain distinct from successful no-match.
REV-042: archived register v0.41; advanced retrieval project to v0.2.0. 24 offline tests passed (10 core, 14 connector/transport/bridge). Example checks/search verify no network requests with disabled registry records. No actual supplier endpoints contacted, tokens provisioned, stores activated or frontend-to-backend connection deployed. First-page coverage and unmapped capabilities remain explicit. Feasibility PDF remains v1.9.

## Multicategory retrieval and first implementation — version 0.41

STG-047 | 9 November 2026 | User-authorized initial implementation.
SRC-108: User requests real implementation and retrieval/presentation design for products, real estate, cars, land, images and videos.
SRC-109: User authorizes secure OpenAI setup via connected account; selected project and 30-day expiration, followed by approved local destination. Key created and stored securely; no plaintext included in research artifacts.
SRC-110: [Multicategory Retrieval and Comparison Blueprint v1.0](Agentify-Multicategory-Retrieval-and-Comparison-Blueprint.md), official sources S1–S5.
SRC-111: [Retrieval Foundation v0.1.0](agentify-retrieval/README.md), runnable Node modules, explicit fictional fixtures and tests.
REQ-CATEGORY-001: Extend design beyond ordinary goods to vehicles, property and land with category-specific requirements, media and comparisons.
DEC-049: The earlier documentation-only boundary is superseded for this explicitly authorized first implementation slice. Existing visual prototype remains simulated and separate; no public deployment, native app or supplier access is implied.
DEC-050: AI extracts draft intent; authorized supplier records provide offers. Media observations do not establish ownership, title, boundaries or condition. Video preprocessing remains a proposal, not implemented native video analysis.
FIND-044: Official documentation supports image input/structured responses; selected initial model lacks native video input. RESO and NHTSA describe scoped data mechanisms, not universal listing access.
FIND-045: Initial live request failed with environment DNS resolution; an approved network-enabled retry succeeded, producing source-quoted property/rent intent and buyer-review output. No API authentication/quota failure inferred.
REV-041: archived register v0.40; added blueprint v1.0 and retrieval foundation v0.1.0. Ten final offline tests passed; four-category fixture demo and no-source status verified. One live text extraction passed before a later budget-period/shorter-question refinement; no second paid call, image live test or real supplier search. Media gallery/player, video processing, full filtering/ranking, app-backend connection and production services remain pending. Feasibility PDF remains v1.9 and excludes expanded implementation scope/costs.

## Global ambition figures and sample counters — version 0.40

STG-046 | 9 November 2026 | Prototype presentation.
SRC-106: User approves growth-target wording and clearly labeled sample participation counters, following the distinction from verified reach.
SRC-107: [Growth Targets and Participation Counters v1.0](Agentify-Growth-Targets-and-Participation-Counters.md), prototype v3.3.
DEC-048: Buyer 1 million+ suppliers and supplier 2 billion+ buyers are explicit global growth targets, not existing participation or verified reach.
PROP-065: Show adjacent SAMPLE — NOT LIVE counters and a deliberate simulated refresh. Future automatic counters require actual aggregate records, definitions and timestamp; no artificial growth.
REV-040: archived register v0.39 and prototype v3.2.1; delivered prototype/review v3.3 and register v0.40. Nine lightweight checks passed for target/sample disclosure, refresh and navigation/state protection. No real participation metrics or external activity. Feasibility PDF remains v1.9.

## Welcome button navigation fix — version 0.39

STG-045 | 9 November 2026 | Prototype bug fix.
SRC-105: User reports Buying/Supplying buttons not working.
FIND-043: Reproduced a delayed saved-state refresh restoring the supplier welcome after Continue had reached business setup. This is a concrete failure path, not proof of every observed client failure.
DEC-047: Add monotonic snapshot revisions and immutable saved snapshots; ignore older/equal state echoes after local interaction while accepting newer external state. Keep welcome continuation destinations on explicit allowlists.
PROP-064: Explicit non-submit button types and prevented default/bubbling behavior for handled prototype clicks; role Continue actions always set the intended role and a valid workspace.
REV-039: archived register v0.38 and prototype v3.2; delivered prototype v3.2.1 and register v0.39. Nine lightweight regressions passed, covering both roles, stale welcome echoes, invalid resume states, newer external state and the sample quote flow. Real-browser reproduction was attempted but installed browser launch timed out; rendered client behavior is not independently verified. No external actions or production integration.

## Separate role welcome screens — version 0.38

STG-044 | 9 November 2026 | Interactive prototype.
SRC-104: User chooses “Show a welcome screen for each role” in response to the Buying/Supplying entry clarification.
DEC-046: Buying and Supplying entry controls open distinct welcome screens before forms. Internal explicitly named inbox/quotation shortcuts remain direct.
PROP-062: Buyer welcome introduces Describe → Compare → Decide, Agentify's assistance and private-plan control, with a primary start/continue action. Supplier welcome introduces Introduce → Connect → Supply, capability/permission boundaries and a primary setup/continue action.
PROP-063: Hide workspace clutter during welcome, adapt the role examples across device previews, retain existing drafts and resume the previous workspace after continuation. Language settings stay available without skipping welcome.
REV-038: archived register v0.37 and prototype v3.1; delivered prototype/review v3.2 and register v0.38. Syntax and 11 lightweight state checks passed for role entries, continuation, language changes and enquiry/quote branches. No browser-render verification, live location, supplier calls or production integration. Feasibility PDF remains v1.9.

## Location-based global language experience — version 0.37

STG-043 | 9 November 2026 | Interactive prototype development.
SRC-101: User authorizes continued prototype development for eventual production; requires all languages and location-based switching for buyer/seller.
SRC-102: [Language Experience and Production Handoff v1.0](Agentify-Language-and-Production-Handoff.md), official references and runtime catalog provenance.
REQ-LANG-001: Global/all-language support is the target; default language follows buyer or seller location. Earlier manual language override remains available.
DEC-045: Buyer and supplier language preferences are separate. Foreign supplier-country selection and delivery destination do not replace buyer location as language source. A saved manual choice takes precedence until auto is restored.
PROP-061: Track selectable inventory, partial/reviewed interface translations and supplier-content support separately; preserve explicit fallback and script differences.
SRC-103: Prototype v3.1: 641-entry language/locale picker, 258 country/region entries, custom tag entry, role/location suggestions, manual override and seven partial translated-label previews plus English.
FIND-042: Catalog inclusion is not all-language translation. The catalog is not a complete human-language registry; critical production translation and accessibility work remains open.
REV-037: archived register v0.36 and prototype v3.0; updated preview v3.1 and production-handoff note. Syntax/16 lightweight checks passed, with script-sensitive region inference inspected separately; no browser layout or live integration verification. Only local UI prototype development performed; no external APIs, supplier messages, positioning access, native packages or production services. Feasibility PDF remains v1.9.

## Buyer and supplier workspace design — version 0.36

STG-042 | 9 November 2026 | Interactive prototype refinement.
SRC-099: User approves the core-flow design and requests creative, precise, beautiful and direct buyer/supplier sections.
SRC-100: Agentify prototype v3.0 and Prototype Review v3.0.
DEC-044: Preserve the approved Buyer → Agentify → Seller value flow as the introduction; refine both role workspaces together.
PROP-059: Buyer requirement composer, scope/destination distinction, mode/quantity, example presets, contextual brief and explicit search-brief review before comparison.
PROP-060: Supplier Business → Locations → Connection sequence, live buyer-visible identity preview, declared capabilities and explicit simulated review.
REV-036: archived register v0.35 and prototype v2.3; delivered refined buyer/supplier concept v3.0, review note v3.0 and register v0.36. Syntax plus 13 lightweight state checks passed; rendered-browser layout and actual integrations not validated. No live search, supplier contact, connection or transaction. Feasibility PDF remains v1.9.

## Confirmed Buyer–Agentify–Seller value flow — version 0.35

STG-041 | 9 November 2026 | User-confirmed product positioning and prototype update.
SRC-097: User confirms: “Buyer expresses demand → Agentify understands, searches, compares and plans → seller provides the offer and fulfills the purchase.”
SRC-098: User asks to add this flow to the prototype.
DEC-043: This is the authoritative core responsibility/value flow. It supersedes screen sequences or mandatory RFQ chains as the main product explanation; detailed conditional transaction steps remain supporting journeys.
REQ-FLOW-001: Present Buyer, Agentify and Seller explicitly, showing Agentify's active value: interpreting demand, multi-supplier API search, comparison and private purchase planning; buyer reviews/confirms and seller supplies terms/fulfillment.
PROP-058: Three-role introduction with Agentify highlighted centrally, buyer/supplier benefit text and a note that seller information feeds search/comparison. No assumption that seller offers only arrive after planning.
REV-035: archived register v0.34 and prototype v2.2; updated Agentify concept to v2.3 and prototype review to v2.3. Copy and script syntax checked; no browser layout verification claimed. Both workspaces/device flows retained; no external actions or implementation changes. Feasibility PDF remains v1.9.

## Correct main commerce flow — version 0.34

STG-040 | 9 November 2026 | Prototype correction.
SRC-095: User states the displayed requirement → offers → enquiry → quotation → review chain does not represent the application.
DEC-042: Restore the existing distinction: enquiry/RFQ is a conditional branch, not a mandatory step for every purchase. The prototype must show scope/country, mode/item, supplier API search, comparison/private plan, reviewed next action and supported supplier handoff.
PROP-057: Main overview revised; sample plan offers reviewed product-page handoff where eligible, alongside clarification enquiry when needed. Quantity/MOQ conflict retains the quote-needed path. Unverified shipping/stock remain visible and handoff never implies purchase.
SRC-096: Agentify concept v2.2, direct handoff plus optional enquiry/quotation branches; no external actions.
REV-034: archived register v0.33 and prototype v2.1; updated register v0.34, Agentify preview and review guide v2.2. Syntax and five lightweight branch checks passed. Browser layout unverified; no real supplier calls, messages, carts or purchases. Feasibility PDF remains v1.9.

## Agentify name and commerce positioning — version 0.33

STG-039 | 9 November 2026 | User-directed copy and brand revision.
SRC-093: User supplies “Agentify” and positioning: “Agentify is an AI-powered, two-sided commerce network that bridges buyers and suppliers globally.” Rejects the former social-sounding headline.
DEC-041: Adopt Agentify as the current design name and the supplied sentence as product positioning. Supersede “A better way to find. A clearer way to connect.”
PROP-056: Buyer and supplier entry copy emphasizes sourcing, offers, order plans, quotations and purchasing enquiries.
SRC-094: Agentify inline commerce prototype v2.1; shared home/header updated, buyer/supplier/device flows retained. New named preview opens at the shared home; old task-owned preview also updated.
REV-033: archived register v0.32 and prior preview; updated register v0.33 and prototype branding/copy. Brand availability, domain and trademark not evaluated; no such validation is implied. Feasibility PDF remains v1.9 with historical project title.

## Shared buyer/supplier prototype redesign — version 0.32

STG-038 | 9 November 2026 | Interactive design concept only.
SRC-091: User correction to include suppliers and buyers together for advertising, followed by approval to redesign and “Next”.
SRC-092: Inline shopping companion prototype v2.0 and [Prototype Review v2.0](Buyer-and-Supplier-Prototype-Review.md).
REQ-SURFACE-002: Design both buyer and supplier experiences together with shared introduction and consistent identity for joint advertising.
PROP-054: Shared role entry, supplier business/location setup, connection declarations, simulated review, status/offer preview and enquiry/quote workspace across device previews.
PROP-055: Demonstrate one buyer-approved enquiry → supplier response → buyer quotation review, preserving request snapshot and unknown costs.
DEC-040: Supplier preview is a responsive workspace, not evidence suppliers need the buyer extension. Buyer confirmation remains separate from supplier quote review and any purchase.
REV-032: archived register v0.31 and previous preview; redesigned interactive concept v2.0 and added review note. Script syntax plus 13 lightweight state checks passed; browser visual inspection not completed and real integrations untested. No supplier contact, accounts, app installation, transactions or backend implementation. Feasibility report remains v1.9.

## First cross-device interactive concept — version 0.31

STG-037 | 9 November 2026 | Local visual prototype, no production integration.
SRC-089: User “Next” following the proposal for three-surface screen layouts and clickable prototype.
SRC-090: Shopping companion inline prototype v1.0; task-owned visualization shopping-companion-prototype.html. Uses fictional suppliers/prices and an example Lagos location with no geographic product restriction.
PROP-053: Laptop full workspace/quick assistant, browser product context and side panel, mobile layout, shared Local/Foreign/country/mode flow, sample results, private plan, exact enquiry review and sample watch.
DEC-039: All search, location detection, enquiries and watches are simulations. Language selector is a preview control without translated screens. No supplier outreach or external APIs. Visual design is a review candidate, not approved final branding.
REV-031: archived register v0.30; added register v0.31 and first interactive preview. Script syntax and eight state-transition checks passed using a lightweight local harness. Full browser visual inspection was not completed because local preview browser was unavailable; no rendered-layout verification claimed. No installed extension, OS integration, mobile build, backend or production implementation. Feasibility report remains v1.9 and predates three-client scope.

## Desktop, browser extension and mobile direction — version 0.30

STG-036 | 9 November 2026 | Product design brief and official-source interaction research.
SRC-086: User requests laptop assistant “like Grammarly”, browser extension and mobile application, with advanced/innovative design.
SRC-087: [Cross-Device Product Vision and Design Brief v1.0](Cross-Device-Product-Vision-and-Design-Brief.md), desktop quick/full workspace, browser side panel, mobile flow, visual direction, shared platform and prototype sequence.
SRC-088: Official Grammarly desktop guide, Chrome sidePanel API and Apple archived Share extension guide, checked 9 November 2026; interaction mechanisms, not our platform compatibility.
REQ-SURFACE-001: Design laptop/desktop, browser-extension and phone-app experiences as connected surfaces of the global platform.
PROP-051: Optional movable/hideable desktop launcher, explicit context sharing, browser side panel, touch-first mobile navigation and unified private plans.
PROP-052: Intent board, geography strip, evidence drawer, decision timeline and version-aware cross-device continuation are prototype hypotheses, not uniqueness claims.
DEC-038: Retain supplier API search as the primary backend; context sharing does not grant all-site access or authorize outgoing actions. No universal OS/browser integration promised.
Q-048: Confirm OS/browser support, branding, account/sync model, optional voice/photo/barcode, desktop context permissions and revised multi-client costs.
REV-030: archived register v0.29; added design brief v1.0 and register v0.30. Feasibility v1.9 remains latest consolidated report but predates expanded client scope; budgets do not cover all clients. No visual prototype, code, extensions or native apps implemented.

## Consolidated feasibility report — version 0.29

STG-035 | 9 November 2026 | Documentation consolidation and PDF verification.
SRC-084: User “next” following the proposal to consolidate the global design and research into the feasibility report.
SRC-085: Feasibility Report v1.9, Markdown and PDF, consolidating register through v0.28 and STG-023–034. No new external browsing or supplier validation in this consolidation.
DEC-037: Current consolidated reading baseline is Feasibility Report v1.9 plus detailed companion documents. It replaces v1.8 as the current feasibility report; archived versions preserve history.
FIND-041: Removed stale first-country prerequisite, same-delivery-country-only local classification and automatic Single Product quantity-of-one mapping. Preserved confirmed global/local/foreign routing and marked unresolved details.
PROP-050: Use capability-gated evidence and separately authorized representative pilots; obtain revised costs/schedule for expanded scope rather than treating historical finance and 20-week examples as current estimates.
REV-029: archived feasibility report v1.8 (Markdown/PDF) and register v0.28; delivered consolidated report v1.9 and register v0.29. Updated architecture diagram, journeys, fields, supplier families, acceptance, data/actions, source index and project gates. Rendered and visually inspected all 24 PDF pages; text/structure checks passed. No implementation, supplier contact, tests of integrations, orders or spending.

### Current document index
| Document | Current version | Purpose |
|---|---|---|
| [Feasibility Report](Universal-AI-Shopping-Feasibility-Report.md) / [PDF](Universal-AI-Shopping-Feasibility-Report.pdf) | 1.9 | Consolidated global project assessment and design |
| [Architecture Review](Multi-Supplier-API-Driver-Architecture-Review.md) | 1.0 | Supplied blueprint evaluation and unsupported-claim corrections |
| [Connection Standard](Supplier-Connection-Standard-and-Installation-Design.md) | 0.4 | Common contract, technology routes and location requirements |
| [Onboarding Plan](Supplier-Compatibility-and-Onboarding-Plan.md) | 1.3 | Supplier assessment and onboarding |
| [Buyer/Supplier Journey](Buyer-and-Supplier-Journey.md) | 1.0 | Full journeys, proposed statuses and exceptions |
| [Journey-to-API Matrix](Journey-to-API-Capability-Matrix.md) | 1.0 | Journey dependencies and evidence |
| [Global Connection Matrix](Global-Supplier-Connection-Evidence-Matrix.md) | 1.0 | Candidate system evidence and gaps |
| [Location/Delivery/Wholesale Review](Location-Delivery-and-Wholesale-Capability-Review.md) | 1.0 | Transaction capability mechanisms and limits |
| [Capability Acceptance Standard](Supplier-Capability-Profile-and-Acceptance-Standard.md) | 1.0 | Future checks C01–C12 and enablement records |
| [Competitive Review](Universal-AI-Shopping-Competitive-Review.md) | 1.0 | Competitor evidence, not architecture equivalence claims |
| [Buyer Demand Research](Buyer-Product-Demand-Research.md) | 1.0 | Qualitative scenario library with source limits |

Historical companion statements that the feasibility PDF remained v1.8 describe their creation stage; this entry supersedes that current-status information. Direct user requirements govern where older proposals conflict.

## Supplier profile and acceptance criteria — version 0.28

STG-034 | 9 November 2026 | Documentation only.
SRC-082: User “next” following proposed exact supplier information/acceptance checks.
SRC-083: [Supplier Capability Profile and Acceptance Standard v1.0](Supplier-Capability-Profile-and-Acceptance-Standard.md); synthesis of previous research, not new external verification.
PROP-048: Standard supplier profile covering identity, separate location fields, permissions, technology, search, offers, stock, wholesale, delivery, actions, watches, commercial and operations evidence.
PROP-049: Twelve capability-specific future acceptance gates, evidence status separate from enablement status, reviewer/owner responsibilities and reusable decision template.
DEC-036: A documented/tested mechanism does not automatically enable a capability or certify all regions, categories or merchants. No actual supplier accepted by this documentation stage.
FIND-040: Delivery quote/cart and protected wholesale contexts require explicit dependency handling; preserve the existing buyer approval and data-sharing requirements.
REV-028: archived register v0.27; delivered acceptance standard v1.0 and register v0.28. All acceptance cases remain unexecuted. No implementation, outreach or transactions. Next proposed work: consolidated feasibility revision; existing PDF remains v1.8.

## Location, delivery and wholesale review — version 0.27

STG-033 | 9 November 2026 | Official-source desk research.
SRC-080: User “next” after proposed location, delivery and wholesale/quotation research.
SRC-081: [Location, Delivery and Wholesale Capability Review v1.0](Location-Delivery-and-Wholesale-Capability-Review.md), sources S1–S6 checked 9 November 2026.
FIND-037: Supplier business country must remain distinct from item/dispatch location; eBay's item-location policy does not establish a universal seller-country API.
FIND-038: Shopify delivery groups and WooCommerce cart APIs provide destination/cart-based delivery mechanisms; full quotes can depend on cart/session actions rather than public product search alone.
FIND-039: Shopify B2B pricing/rules depend on supported merchant setup and authorized buyer/company context. BigCommerce B2B documents quote requests, messages and checkout progression; actual merchant access remains unverified.
PROP-047: Preserve buyer approval before supplier-side cart changes or personal-data sharing needed for a delivery quote; private order planning remains separate. Record contextual wholesale terms without cross-buyer reuse.
DEC-035: Record documented mechanisms as feasibility evidence, not verified supplier availability, universal RFQ support or worldwide delivery.
REV-027: archived register v0.26; delivered capability review v1.0 and register v0.27. No API calls, carts, quotes, outreach, implementation or purchases. Feasibility PDF remains v1.8.

## Global connection evidence review — version 0.26

STG-032 | 9 November 2026 | Official-source desk research.
SRC-078: User “next” following proposed representative global connection research.
SRC-079: [Global Supplier Connection Evidence Matrix v1.0](Global-Supplier-Connection-Evidence-Matrix.md), ten cases; sources S1–S7 checked 9 November 2026.
FIND-034: Direct storefront APIs, marketplace buyer search and merchant-authorized management APIs require separate driver assumptions. A shared contract does not confer equal permissions or capability.
FIND-035: BigCommerce docs distinguish private server-to-server tokens from browser storefront tokens; generic browser snippets do not replace authorized server access.
FIND-036: Salla merchant-scoped authorization and eBay buyer search provide contrasting documented routes. Lazada full-body visibility limited, Mercado Libre reference returned 403, and usable official Alibaba product-search access evidence was not established. These remain gaps, not claims that APIs do not exist.
PROP-046: Prioritize focused permission/data mapping for documented direct-store platforms and contrasting Salla/eBay routes. Verify seller geography, delivery, wholesale/quotes, watches and attribution separately.
DEC-034: Record systems as connection candidates, not actual participating suppliers. No tested, approved or worldwide coverage status is assigned.
REV-026: archived register v0.25; delivered global connection matrix v1.0 and register v0.26. No supplier API calls, credentials, installs, outreach or implementation. Feasibility PDF remains v1.8.

## Journey-to-API traceability — version 0.25

STG-031 | 9 November 2026 | Documentation and official-source desk research.
SRC-075: User instruction “next” following the proposed journey-to-capability mapping.
SRC-076: [Journey-to-API Capability Matrix v1.0](Journey-to-API-Capability-Matrix.md), covering B1–B13 and S1–S10, dependencies, required records and action rules.
SRC-077: Matrix sources E1–E4 checked 9 November 2026: Shopify search, ProductVariant and cartCreate; WooCommerce Products API.
FIND-032: Examined platform docs support product search, variant/product data and a cart/checkout URL mechanism. Documentation does not establish access to any particular supplier.
FIND-033: Wholesale terms, location accuracy, delivery, RFQ/replies, watches and commissions require distinct capability evidence; search access is insufficient to infer them.
PROP-045: Maintain requirement/proposal/documented/unverified/tested evidence distinctions and capability-specific activation gates. No integration is marked tested.
DEC-033: Next research matrix may use globally representative suppliers/systems without selecting an exclusive country. Preserve scope and separate platform mechanism from supplier participation.
REV-025: archived register v0.24; delivered traceability matrix v1.0 and register v0.25. No implementation, supplier API calls, outreach, accounts, purchases or technical tests. Feasibility PDF remains v1.8.

## Consolidated buyer and supplier journey — version 0.24

STG-030 | 9 November 2026 | Documentation only.
SRC-073: User approval “Good, next” following the proposal to consolidate the complete buyer/supplier journey.
SRC-074: [Buyer and Supplier Journey v1.0](Buyer-and-Supplier-Journey.md), synthesis of confirmed requirements and labeled proposals; no fresh external verification.
PROP-043: Buyer stages B1–B13 and supplier stages S1–S10, with separate location fields, source-limited comparisons, private plans, exact action review, replies and supported handoffs.
PROP-044: Proposed lifecycle states, explicit partial/failed/uncertain outcomes, renewed review after material changes and capability-specific watch triggers.
DEC-032: Consolidation preserves global scope and direct location-routing requirements. Detailed screen inventory, status model and multi-supplier order workspace are proposals, not new confirmed scope.
Q-047: Resolve local boundary/delivery-location interaction, single-product semantics, optional multi-supplier plan grouping, sign-in requirements, watch channels and retention. Existing geography and business questions remain open.
REV-024: archived register v0.23; delivered consolidated journey v1.0 and register v0.24. Next proposed stage is journey-to-driver/data/evidence traceability. Feasibility PDF remains v1.8 and is not represented as consolidated. No implementation, supplier contact, tests or transactions.

## Automatic buyer location and seller matching — version 0.23

STG-029 | 9 November 2026.
SRC-072: Direct user: automatic buyer location identification, editable delivery location and collection of seller locations for matching.
REQ-GEO-003: Support automatic buyer location identification with manual correction/fallback; delivery destination remains editable.
REQ-GEO-004: Collect seller locations and use them for local buyer/supplier matching.
DEC-031: Record detection/editing and seller-location matching as confirmed requirements; no implementation or measurement is implied.
PROP-042: Keep detected location, selected search location and delivery destination separate; propose explicit scope choice when delivery changes rather than silent rerouting. Collect location source/date and distinguish business/branch/dispatch/service coverage.
Q-046: Finalize the local search anchor when buyer location differs from delivery destination; define location precision/retention and branch handling. Existing same-location granularity question remains open.
REV-023: archived register v0.22, connection design v0.3 and onboarding plan v1.2; updated them to register v0.23, connection design v0.4 and onboarding plan v1.3. Added confirmed requirements and clearly labeled proposed handling. No implementation, supplier contact or coverage validation. PDF remains v1.8.

## Confirmed location routing — version 0.22

STG-028 | 9 November 2026.
SRC-071: Direct user: suppliers in a location connect to buyers in that location; for foreign searches the buyer chooses the supplier country.
DEC-030: Confirm local same-location routing and foreign buyer-selected supplier-country routing. Preserve dispatch and delivery eligibility separately.
REQ-GEO-001: Foreign journey includes supplier country selection; search stays within that country unless buyer changes it.
REQ-GEO-002: Local suppliers match the buyer's confirmed location; geographical granularity remains open.
PROP-041: Add search mode, buyer location/destination and selected supplier country to the common request design; do not silently widen unsuccessful searches.
Q-045: Define local location granularity (city/area/radius) in a later design step. Country choice is supplier location, not assumed manufacturing origin.
REV-022: archived register v0.21, connection design v0.2 and onboarding plan v1.1; updated connection design to v0.3 and onboarding plan to v1.2 with authoritative location-routing clarification. Prior same-country-only local rule and unrestricted foreign examples superseded. PDF remains v1.8; no implementation.

## Global buyer/supplier scope clarification — version 0.21

STG-027 | 9 November 2026 | Attachment review and scope correction.
SRC-069: User confirms no particular country: global connection between buyers and suppliers.
SRC-070: Architectural Feasibility Report (1).md, supplied by user; reviewed buyer frontend, local/international router, section 2.1 routing preferences and section 3 geographical classification. Proposed design, not verified delivery coverage.
DEC-029: Global buyer/supplier scope is confirmed. A first buyer country/category is not a prerequisite for continuing architecture research. Earlier Q-044 country-selection dependency is superseded; market-specific testing may use example destinations without restricting platform scope.
FIND-030: Attachment groups supplier searches into local and foreign/international routes relative to buyer geography; it does not designate an exclusive buyer country or provide a complete country-registration workflow.
FIND-031: Diagram's association of Shopify/WooCommerce with local and REST/GraphQL with foreign must not become a routing restriction. Either technology can serve suppliers in either group.
PROP-040: For each shopping request, preserve buyer delivery destination, supplier seller location, dispatch location and delivery eligibility separately. Buyer chooses local or foreign; language stays independent. Exact mixed seller/dispatch classification remains open.
REV-021: reconciled interrupted global-scope edit: onboarding plan v1.1 already saved; archived register v0.20 and updated register to v0.21. No separate v0.21 source PDF revision; feasibility PDF remains v1.8. No implementation, supplier contact or tested global coverage.

## Supplier compatibility and onboarding plan — version 0.20

STG-026 | 9 November 2026 | Documentation only.
SRC-067: User authorization “Let go ahead” following the proposed supplier compatibility and onboarding plan.
SRC-068: [Supplier Compatibility and Onboarding Plan v1.0](Supplier-Compatibility-and-Onboarding-Plan.md); process design derived from confirmed requirements and existing connection documentation, not fresh supplier-specific evidence.
PROP-038: Use structured supplier records, capability-specific acceptance, route selection based on authorized product-system access, and explicit onboarding/disconnection steps.
PROP-039: Proposed five-case assessment sample: two local, two foreign and one restricted/no-API case. Case slots are unfilled, not actual suppliers or validated integrations.
DEC-028: Preserve unknown/documented/supplier-confirmed/tested/unsupported distinctions. Search acceptance never implies optional action, wholesale or alert capability acceptance.
Q-044: Buyer country/region and first category are required to select real supplier candidates. User asked via clarification; optional supplier names also requested. No market inferred from user location.
REV-020: archived register v0.19 and delivered onboarding plan v1.0, with future checks, evidence matrix template and next-stage dependencies. No suppliers selected, contacted, tested or activated; no implementation or spending. Feasibility PDF remains v1.8.

## Website technology compatibility — version 0.19

STG-025 | 9 November 2026 | Documentation and official-source review.
SRC-065: User explicitly requires different supplier website technologies, including React, JavaScript, Node.js and Angular.
SRC-066: Supplier Connection Standard and Installation Design v0.2, technology compatibility section; sources S6–S9 (React, Angular, Node.js and MDN HTTP), checked 9 November 2026.
REQ-TECH-001: Accommodate heterogeneous supplier website technologies through the common communication contract and suitable authorized adapters; exact compatibility must be validated.
FIND-029: Front-end framework, server runtime and commerce platform are separate layers. The visible framework does not establish API access or required connector installation.
PROP-036: Choose integration by commerce data source, permissions and hosting capability; prefer existing authorized APIs, then platform apps/plugins or server endpoints. Browser widgets remain optional.
PROP-037: Use a common specification before prioritizing language-specific packages; record tested versions and capabilities rather than promising universal installation.
Q-043: Which technology combinations occur in the initial supplier sample, and who owns package deployment, upgrades and support?
REV-019: archived register v0.18 and connection design v0.1; delivered connection design v0.2 with compatibility matrix and assessment process. Existing feasibility PDF remains v1.8. No implementation, contacts or tests.

## Supplier connection standard — version 0.18

STG-024 | 9 November 2026 | Documentation and official-source research only.

SRC-063: User authorization: “let move to the next”, following the proposal to define the common supplier connection standard and installation options.
SRC-064: [Supplier Connection Standard and Installation Design v0.1](Supplier-Connection-Standard-and-Installation-Design.md), with sources S1–S5 checked 9 November 2026: Shopify Storefront API, WooCommerce products and extension documentation, WordPress custom endpoints and WooCommerce Store API overview.
FIND-028: Official platform documentation supports product API access and platform-specific extension mechanisms. It does not prove universal installation, merchant participation, wholesale compatibility, latency or commercial access.
PROP-034: Use one versioned HTTPS/JSON communication contract with existing API drivers and optional platform-specific supplier connectors; do not require every website to use one programming language.
PROP-035: Define declared capabilities, normalized offer fields, explicit missing-data/error states, read/write separation, buyer-approved writes, supplier onboarding and disconnection criteria. Full catalog replication and browser fallback remain outside the baseline proposal.
DEC-027: Editorial stage disposition: connection standard is a research draft, not a published standard or implemented integration. Technical access evidence and supplier-specific verification remain distinct.
Q-042: Which candidate suppliers and distribution/support arrangements will validate onboarding effort and capability completeness? Cache, initial market/category, purchase mode and local/foreign definitions remain unresolved.
REV-018: archived register v0.17; added STG-024, SRC-063–064, FIND-028, PROP-034–035, DEC-027 and Q-042. Delivered connection standard v0.1. Feasibility PDF remains v1.8. No implementation, supplier contact, installation or spending.

## Architectural clarification — version 0.17

STG-023 | 9 November 2026 | Documentation only.

SRC-060: User clarification: “we're using Multi-supplier API driver”.
SRC-061: User-supplied Architectural Feasibility Report.md; proposed blueprint, not independently verified evidence or implementation authorization.
SRC-062: [Architecture Review v1.0](Multi-Supplier-API-Driver-Architecture-Review.md), attachment assessment and reconciliation with existing requirements. No fresh external verification or performance tests.

DEC-026: Confirm multi-supplier API drivers as the primary architecture: common buyer request, supplier-specific translation, authorized parallel searches, sourced normalized offers and buyer-approved downstream actions. This refines the existing API requirement.
FIND-026: Architecture must be compared separately from consumer feature and referral overlap. Existing evidence does not establish complete architectural equivalence or uniqueness.
FIND-027: The attachment proposes catalog caches, browser fallback and particular dependencies, and makes unsupported accuracy, latency, access, compliance and margin guarantees. These are not accepted by inclusion in the attachment.
PROP-033: Define explicit driver capabilities, partial-result statuses, offer timestamps and separate approval-gated writes; validate actual supplier access before coverage claims.
Q-041: Which initial market/category and suppliers? What caching boundary and non-API policy? Existing geography, purchase mode and revenue questions remain open.

Superseded description: a coupon/referral comparison app alone is insufficient to describe the architecture. Preserve the previous competitive evidence. Do not adopt the supplied guarantees of universal access, perfect accuracy or established profit.

Current reading set: Feasibility Report v1.8 plus Architecture Review v1.0. The PDF remains v1.8 and has not been consolidated with this stage.
REV-017: archived register v0.16; added STG-023, SRC-060–062, DEC-026, FIND-026–027, PROP-033 and Q-041. No implementation, supplier contact or spending.

## Current detailed competitive review — version 0.16

Recorded: 9 November 2026 (Asia/Bahrain). STG-022 — Competitive overlap and referral model review.

User asked for a thorough check and identified Honey, Capital One Shopping and Google Shopping referrals. Delivered [Competitive Review](Universal-AI-Shopping-Competitive-Review.md) v1.0, covering twelve services/product families, source confidence, named-service revenue models, broader AI/B2B overlap, availability limits and a proposed matched-task benchmark.

SRC-055: Current user request “check very well” and supplied comparators “Honey, capital one shopping, google shopping referrals”.
SRC-056: Competitive Review v1.0, 2026-11-09, source register C01–C23; official service help, terms, technical documentation and publisher descriptions. No accounts, supplier messages, purchases or independent performance tests.
SRC-057: [Honey commissions](https://help.joinhoney.com/article/30-how-does-honey-work), [comparison](https://help.joinhoney.com/article/355-honeys-real-deal-comparison), [Droplist](https://help.joinhoney.com/article/79-what-is-droplist), checked 2026-11-09.
SRC-058: [Capital One Shopping guide](https://www.capitalone.com/learn-grow/money-management/capital-one-shopping/) and [U.S. terms](https://capitaloneshopping.com/our-terms/terms-of-service), checked 2026-11-09; documented consumer features and commission/eligibility constraints.
SRC-059: [Google free listings](https://support.google.com/merchants/answer/13889434?hl=en) and [Shopping ads](https://support.google.com/google-ads/answer/2454022?hl=en), checked 2026-11-09; traffic/handoff and paid ads are distinct from a general sale-commission claim.

FIND-022: Comparison, price notifications and merchant-paid qualifying-purchase revenue substantially overlap Honey/Capital One Shopping; wholesale outreach and negotiation also overlap documented sourcing services.
FIND-023: Google Shopping referral traffic cannot be treated as evidence of an affiliate commission per sale. Free listings, paid ads, merchant commission and user-referral incentives are separate mechanisms.
FIND-024: Documented competitor conditions matter: Capital One's reviewed U.S. terms prohibit resale; Honey Droplist's tracked drop excludes shipping/tax/handling; service geography and exact features vary. These are bounded source findings, not blanket claims about every comparison or region.
FIND-025: Twelve-service desk review establishes broad overlap but neither proves one exact universal equivalent nor proves a defensible unmet niche.

DEC-025: Editorial feasibility assessment is technical feasibility with unproven differentiation; no broad-build recommendation based on novelty. This is a research conclusion, not a user cancellation.
PROP-032: Run matched buyer-task comparisons and assess focused build, licensed integration/partnership and use-existing options. Do not treat a different selector layout or data architecture as proof of buyer value.
Q-040: Which revenue path is intended: sale commission, supplier subscription, paid placement, buyer rewards or a combination? Named examples alone do not approve rewards or a new business model.
Q-038/039 remain open for measurable advantage and project direction.

Report revised to v1.8: competitive section rewritten, executive assessment strengthened and source links added. Earlier budgets remain illustrative and do not fund or validate a competitive position.
REV-016 / 0.16, 2026-11-09: added STG-022, SRC-055–059, FIND-022–025, DEC-025, PROP-032 and Q-040; archived v0.15 and report v1.7; no implementation, external contact or spending.

## Competitive evidence update — version 0.15

Recorded: 9 November 2026 (Asia/Bahrain). User observation: many existing sites appear to offer the same concept.

| Source | Documented overlap with our proposed design | Evidence limitation |
|---|---|---|
| SRC-052 [Accio automated sourcing guide](https://www.accio.com/wow/doc-help-automated-sourcing.html), updated 2026-10-23; checked 2026-11-09 | Describing specifications/quantity/destination/deadline, finding suppliers, comparison, authorizing outreach and negotiating quotations | Publisher documentation; no hands-on test, regional coverage comparison or quality benchmark |
| SRC-053 [Google shopping announcement](https://blog.google/products-and-platforms/products/shopping/agentic-checkout-holiday-ai-shopping/), 2025-11-13; checked 2026-11-09 | Conversational shopping, comparisons, local stock enquiries and notifications, buyer-confirmed eligible checkout | Announcement with country/category/merchant limits; present local availability not tested |
| SRC-054 [Suppliers AI](https://suppliers.ai/), checked 2026-11-09 | Requirement-to-shortlist workflow, quote/MOQ/lead-time comparison, supplier evidence, RFQs and purchase-order workflow | Publisher claims; actual accuracy, response rates and market coverage not independently tested |

FIND-021: Significant overlap exists in both retail shopping and wholesale sourcing; order planning, supplier messaging and approval cannot be assumed unique. A feature absent from a reviewed marketing page is unknown, not proven absent from the competitor.
DEC-024: Editorial feasibility correction: technical feasibility and proposed design do not establish commercial differentiation. No unique-market-position claim is supported by this review.
PROP-031: Compare the same buyer tasks in the selected geography/category across existing services and our proposed workflow. Measure useful supplier coverage, all-in comparable cost, matching accuracy, completion effort, supplier response, language usability and willingness to switch/pay.
Q-038: Which specific underserved buyer task, supplier network or geography gives this platform a measurable advantage over existing retail/sourcing services?
Q-039: Should the project pursue a focused niche, integrate an existing sourcing service, or change direction if comparative validation shows no material advantage?

The feasibility report remains v1.7. This register update adds competitive evidence; it does not claim the PDF has been revised. Its conditional technical assessment remains valid, while investment decisions must include the competitive findings here.

REV-015 / 0.15, 2026-11-09: added SRC-052–054, FIND-021, DEC-024, PROP-031 and Q-038/039; archived v0.14. Documentation research only; no competitor account interaction, external outreach or implementation.

## Supplier distinction and communication update — version 0.14

Recorded: 9 November 2026 (Asia/Bahrain).

REQ-023 — Confirmed Requirement: Local Supplier and Foreign Supplier must be distinguished throughout discovery, comparison, planning and supplier interaction.
REQ-024 — Confirmed Requirement: identify when the buyer's situation requires a message to the supplier and support that workflow.
SRC-050: Current user clarification: “Foreign supplier and local supplier are different, we must be able to differentiate the two, if is a situation we need to send message to supplier, we needs to know, we just makes sure every is implemented professionally”.

PROP-027: Separate contracting-seller location from offer dispatch origin, branch, delivery destination and return/service location; retain provenance and verification.
PROP-028: Proposed Local/Foreign supplier label based on contracting seller country relative to buyer delivery country, with dispatch shown separately. Final geographic rule remains Q-028.
PROP-029: Communication gate identifies missing/estimated/conflicting terms or acceptance needs; prepares a targeted message only where needed; buyer confirms exact recipient, content, channel and shared data before sending.
PROP-030: Supplier capability/classification checklists, message logs, deduplication, response tracking, translation fidelity and later acceptance scenarios.

DEC-022: Direct requirement confirms the distinction and communication need, not an exact legal/dispatch classification. Professional implementation remains a design/acceptance expectation; documentation is the current authorized work.
DEC-023: A Foreign label does not force messaging; a Local label does not imply complete information. Both require the same buyer confirmation before buyer-specific supplier communication.
SUP-016: The earlier proposal to determine supplier nationality solely by dispatch country is refined by separate seller-country and shipment-origin dimensions. Local/Foreign final semantics remain unconfirmed.

SRC-051: [International Trade Administration guidance](https://www.trade.gov/know-your-incoterms), checked 2026-11-09; shipping/task/risk allocation concepts, not a determination of any jurisdiction's taxes or a particular contract's terms.

Q-028 update: Proposed seller-country classification now replaces the dispatch-led default; confirm geographic boundary and mixed seller/dispatch cases before adopting it as a requirement.
Q-037: Which supplier enquiry channels/capabilities, response deadlines and language review rules should be supported initially?
Q-032/033 remain open for submission commitment types and alert settings.

Report v1.7 section 10.4 records distinct Local/Foreign workflows, mixed-country cases, communication triggers, approval/response controls and professional delivery checks.
REV-014 / 0.14, 2026-11-09: added REQ-023/024, PROP-027–030, DEC-022/023, SRC-050/051, SUP-016 and Q-037; refined Q-028; previous versions archived. No supplier contacted or software implemented.

## Buyer demand research update — version 0.13

Recorded: 9 November 2026 (Asia/Bahrain). Stage STG-021 — Public buyer demand patterns.

REQ-022 — Confirmed research requirement: search online buyer product demands to learn ideas and improve the platform. SRC-046: current user instruction, “We to search online all buyer possible product demand, so we can learn or get idea from there”.

Delivered [Buyer Product Demand Research and Design Learning Register](Buyer-Product-Demand-Research.md) v1.0: five public buyer-thread observations across five category families; official RFQ and Trends guidance; 18 proposed demand patterns; 12-family coverage matrix; source/limitation records and an update process. This is an initial qualitative sample, not exhaustive demand coverage or a market-size estimate.

SRC-047: Companion demand research register v1.0, 2026-11-09; OBS-001–005 link actual public request threads. Evidence is unverified self-reported need, not independently verified transaction or supplier advice.
SRC-048: [Alibaba RFQ guidance](https://seller.alibaba.com/businessblogs/alibaba-rfq-how-buyers-post-requests-and-sellers-respond-px002drbj), accessed 2026-11-09; structured request workflow, not demand-volume evidence.
SRC-049: [Google Trends data FAQ](https://support.google.com/trends/answer/4365533?hl=en), accessed 2026-11-09; normalized search-interest limitations, not purchase counts.

FIND-020: Reviewed buyers express constraints beyond product names: use/durability, compatibility, MOQ/customization, delivery affordability and event requirements. Qualitative evidence in OBS-001–005; prevalence is not measured.

PROP-026: Curated demand-pattern library and category-specific clarification; separate purpose, buying mode and quantity. Add applicable sample/customization, compatibility, dimensions, delivery/service and arrival-date fields to search/order/watch specifications.
DEC-021: Editorial evidence decision: learning means reviewed design/scenario improvements; no automatic training, large-scale collection, contacts or targeted marketing authorized by this stage.

Q-035: Which launch geography, language and category gaps should the next public-request sample fill? Current observations are English-heavy and not representative.
Q-036: Which proposed clarification fields and demand patterns should become the initial buyer-question templates, and how should later user validation evaluate them?

STG-021 closeout: desk research delivered; report revised to v1.6 with section 4.4; market-volume, multilingual/regional coverage and user validation remain pending.
REV-013 / 0.13, 2026-11-09: added REQ-022, SRC-046–049, FIND-020, PROP-026, DEC-021, STG-021 and Q-035/036; archived prior versions; no implementation or outreach.

## Assisted order and availability update — version 0.12

Recorded: 9 November 2026 (Asia/Bahrain).

| ID | Confirmed requirement | Source |
|---|---|---|
| REQ-019 | Help the buyer plan the order | SRC-043 |
| REQ-020 | Obtain buyer confirmation before sending the order/request to the supplier | SRC-043 |
| REQ-021 | Alert the buyer when a supplier is available | SRC-043 |

SRC-043: Current user instruction: “We must help to plan the buyer order and the buyer confirm before sending, and alart user when supplier is available, we need to plan everything in detail”.

PROP-023: Private draft, supplier allocation, review of recipients/shared information, revision-bound confirmation, request state machine and partial/ambiguous submission handling.
PROP-024: Opt-in availability watches, event-specific matching, refreshed evidence, deduplication, language/channel preferences and review after alerts.
PROP-025: Plan/confirmation/submission/watch/notification records and capabilities; extend budget and workload estimates for the new scope.

DEC-019: Confirmation-before-send governs buyer-specific supplier order/request writes. Discovery is distinct. Payment remains at supplier checkout under the working boundary. Binding-order/reservation authority and the exact send operation are not silently approved.
DEC-020: Alerts do not authorize automatic ordering, accepting substitutions, reusing expired approvals or sending supplier requests without the specified confirmation.

SRC-044: [Shopify inventory-related events](https://shopify.dev/docs/apps/build/events/migrate-from-webhooks), checked 2026-11-09; event/access mechanisms, not universal supplier support or a completed buyer notification service.
SRC-045: [WooCommerce webhooks](https://developer.woocommerce.com/docs/apis/rest-api/v3/webhooks/), checked 2026-11-09; product-update topics support change detection; watch matching and buyer notifications are proposed design.

Q-031: Does “supplier available” mean connected, item/quantity ready, delivery possible, accepting enquiries or response ready?
Q-032: Which sends are non-binding enquiries, quote requests, prepared carts, reservations or binding orders?
Q-033: Which alert channels, frequency/quiet-hour rules, monitoring intervals and expiry are required?
Q-034: What revised budget, service targets and schedule cover order planning, confirmation, supplier submission and ongoing monitoring?

Report v1.5 sections 6.2–6.4 document these flows, fields, states, controls and later acceptance scenarios. Earlier financial/schedule examples are not costed for the expanded scope.

REV-012 / 0.12, 2026-11-09: added REQ-019–021, PROP-023–025, DEC-019/020, SRC-043–045 and Q-031–034; previous versions archived. Documentation only: no order sent, watch activated, message delivered, integration implemented or automation created.

## Buyer purchase type update — version 0.11

Recorded: 9 November 2026 (Asia/Bahrain).

REQ-018 — Confirmed Requirement: differentiate a buyer seeking Wholesale, Retail or a Single Item. Source: SRC-042, current user instruction.

PROP-021: Place purchase-type selection after Local Supplier/Foreign Supplier and before item description. Proposed journey: supplier scope → purchase type → item description and quantity → eligible offers → comparison → supported supplier handoff.

PROP-022: Record buying mode and quantity separately, with supplier minimum order, pack size, tier pricing, eligibility and quote status. A supplier may support several purchase types. These details are recommended design, not a claim that every connected API exposes them.

DEC-018: The purchase-type distinction is confirmed; precise category definitions and step placement are proposed. REQ-017 still establishes supplier-scope selection before describing the item; this added step refines that journey without reversing it.

SRC-042: Current user message: “we should in the buyer may want wholesales, retail or single product, we should differentiate this”.

Q-029: Does “single product” mean one unit of a product or one product type/SKU in a chosen quantity? The current proposed label is Single Item, meaning one requested unit.
Q-030: What qualifies a buyer for wholesale pricing, and which suppliers support minimum-order/tier terms, trade accounts or quote requests?

The feasibility report is revised to version 1.4 with section 6.1 covering purchase types, quantity, minimum orders, packs, price tiers and quote limitations. This adds a supplier-capability dependency, not an unsupported claim that wholesale search needs a new technical invention.

REV-011 / 0.11, 2026-11-09: added REQ-018, PROP-021/022, DEC-018, SRC-042 and Q-029/030; refined the proposed journey and offer contract; preserved prior report/register versions. No implementation performed.

## Buyer journey correction — version 0.10

Recorded: 9 November 2026 (Asia/Bahrain). Direct user clarification establishes the opening order of the journey.

REQ-017 — Confirmed Requirement: first ask the buyer to choose **Local Supplier** or **Foreign Supplier**; after that choice, ask the buyer to describe the item.

The language selector remains available throughout. Collect or confirm the shopping/delivery location when needed to interpret Local/Foreign and supplier eligibility; it is not a replacement for the first supplier-scope choice. The geographic definition remains Q-028.

DEC-017: Adopt the confirmed sequence “choose supplier scope → describe item → resolve necessary details → search matching suppliers → compare offers → supplier handoff.” REQ-017 refines REQ-016 and overrides any earlier proposed journey ordering that put item description before supplier-scope selection.

SRC-041: Current user clarification: “the buyer journey, local supplier or foreign supplier , buyer choose, describe item”.

SUP-015: The earlier section 6 opening, which described language/location and item description without the explicit first supplier-scope choice, is replaced by the clarified order.

REV-010 / 0.10, 2026-11-09: added REQ-017, DEC-017, SRC-041 and SUP-015; rewrote the opening buyer journey and search-home description in report version 1.3; archived previous versions. Documentation only.

## Buyer search scope update — version 0.9

Recorded: 9 November 2026 (Asia/Bahrain). This direct instruction adds to the prior baseline.

| ID | Requirement | Status and source |
|---|---|---|
| REQ-016 | Ask the buyer to choose Local or Foreign when searching for suppliers/products | Confirmed Requirement; SRC-040, current user instruction |

PROP-020: Present the choice before supplier search, keep it visible/changeable, preserve it independently of language, and do not silently widen a Local search to Foreign. Proposed geographic baseline: Local within the selected delivery country; Foreign outside it, using service/dispatch evidence and explicit unknowns. Country/city/distance boundaries and treatment of cross-border businesses remain product choices.

DEC-016: Buyer-selected Local/Foreign scope becomes an explicit search input. Earlier recommendations for automatic wider search must respect this choice. Exact geographic definitions are not yet confirmed.

SRC-040: Current user message: “The application should ask local or foreign for buyer to choose.”

SUP-014: Unconditional expansion from nearby/local suppliers to foreign suppliers is superseded where it conflicts with REQ-016; obtain a buyer scope change before expanding beyond Local. A combined “Both” option has not been requested or approved.

Q-028: Does Local mean the delivery country, a city, or a chosen radius, and should classification use seller location, dispatch origin or both? Country-based dispatch classification is the present proposal, not a confirmed definition.

Report version 1.2 adds section 10.3 for the buyer scope selector, proposed classification rules, contract fields and later acceptance scenarios. REV-009 / 0.9, 2026-11-09: added REQ-016, PROP-020, DEC-016, SRC-040, SUP-014 and Q-028; preserved previous versions. Documentation only.

## Marketing requirement update — version 0.8

Date: 8 November 2026 (Asia/Bahrain).

| ID | Requirement | Status and source |
|---|---|---|
| REQ-015 | Advertising for the app should address and show both buyers and suppliers | Confirmed Requirement; SRC-039, current user clarification |

Interpretation recorded: advertise the platform's buyer and supplier roles and benefits. This instruction does not by itself select an in-app advertising inventory, sponsored ranking rule or paid campaign budget.

PROP-019: Use a combined platform introduction plus separate buyer and supplier messages, sign-up/connection journeys and success measures. Show the buyer requesting and comparing products and suppliers connecting supported store search APIs to receive qualified discovery/referrals. Exact campaign wording, channels and spend remain proposed.

DEC-015: App promotion has two audiences. Coordinate recruitment and buyer promotion by available location/category coverage so the advertised experience is supported. Detailed channel sequencing remains a recommendation.

SRC-039: Current user message: “The App advertisment, we show the two supplier and buyer.” Authority for audience scope; no external source is required to establish this product instruction.

The feasibility report is revised to version 1.1 with section 17.1 covering audience messages, actions, two acquisition funnels, coverage-aware sequencing and separate buyer/supplier cost measures. Advertising costs remain excluded from the illustrative operating scenarios until a campaign budget is chosen.

Q-027: Which advertising channels, initial locations/categories, campaign languages and acquisition budgets should be selected for buyers and suppliers?

REV-008 / 0.8, 2026-11-08: added REQ-015, PROP-019, DEC-015, SRC-039 and Q-027; updated report to v1.1; preserved prior register/report versions. No advertisement created, published or purchased.

## Feasibility assessment — version 0.7

Stage ID: STG-020 — Full project feasibility and proposed design. Date: 8 November 2026 (Asia/Bahrain). Report: [Universal AI Shopping Platform Feasibility Report](Universal-AI-Shopping-Feasibility-Report.md), version 1.0; [shareable PDF](Universal-AI-Shopping-Feasibility-Report.pdf).

The report covers product scope, buyer/supplier interfaces, system architecture, common API operations, supplier onboarding, location, language, matching, data structure, AI responsibilities, security, checkout, attribution, complaints, legal review scope, business model, unit economics, staffing, roadmap, validation and risk ownership.

### Assessment and authority

The core design is technically feasible through established components. Recommended next action is focused validation followed by a gated pilot; unrestricted commercial/worldwide feasibility is not established. No new implementation authorization is inferred.

All direct user requirements, including API-based supplier search, location grouping, Google Maps and independent buyer language selection, remain current. The report develops proposed details without converting them into confirmed requirements. Historical no-catalog and supplier-payment boundaries retain their recap-only provenance until recovered or confirmed.

Technical capability, operational participation and profitability are separate conclusions. The financial model is an illustrative USD planning scenario, not a forecast, quotation or approved budget. Its base scenario is loss-making at 100,000 searches per month. No demand study, supplier installation, order, benchmark or legal clearance is claimed.

### Additions to the registers

- SRC-037: Current user request to create a complete feasibility report identifying design, structure and all project aspects. Authority for this documentation deliverable.
- SRC-038: Feasibility report version 1.0, dated 2026-11-08; evidence index E1–E21 links primary publisher sources and the current project record. A derived assessment, not independent field evidence. Sources include current supplier API documentation, Google Maps capabilities/policies/pricing, GS1, established architecture patterns, OWASP, W3C, commerce event documentation and competitor publisher announcements.
- FIND-017: The proposed core flow can be specified using existing search, location, matching and reliability approaches. Report sections 7–14; technical integration validation remains pending.
- FIND-018: Purchase attribution is a supplier/commercial dependency essential to commission income; referral clicks alone are not order evidence. Report section 15 and E16.
- FIND-019: Financial viability is sensitive to conversion, order value, commission, attribution, returns/exclusions and per-search cost. Report section 18 provides explicit assumptions, formulas and verified arithmetic; no forecast is established.
- PROP-016: Responsive buyer interface, supplier workspace and operations workspace; modular application with background workers and separable components. Report sections 5–9.
- PROP-017: Supplier-hosted checkout, verified referral/purchase reconciliation and complaint assistance under the stated working business boundaries. Report sections 15–17.
- PROP-018: Illustrative preparation budget, operating scenarios, provisional service objectives and gated 20-week roadmap. Report sections 14/18–21. All values require project selection and evidence before commitment.
- DEC-014: Editorial assessment: label the recommendation a conditional go for validation, not an approved implementation or a commercially proven investment.
- STG-019: Supplier participation and buyer journey documentation is addressed within report sections 5/6/8/15–17; detailed terms, jurisdiction and owner choices remain open.
- STG-020: Feasibility documentation delivered; supplier, customer, economic and jurisdiction-specific validation not completed.

### Question dispositions and next work

Q-011/012 have concrete proposed ranking, commission, attribution and complaint structures in the report; product choices remain open. Q-013 now has recommended readiness gates, not approved thresholds. Q-019–023 remain product choices for launch scope, service targets, contract adoption and language coverage. Q-001 remains a historical evidence gap.

- Q-024: Which geography, categories, supplier participation terms and commission assumptions can be supported by buyer/supplier evidence?
- Q-025: What fully quoted budget and acquisition/retention economics replace the report's illustrative financial assumptions?
- Q-026: What legal, contractual and privacy requirements apply to the selected operating entity, buyer/supplier markets and actual service role?

Next documentation work: select a practical validation brief with market/category hypotheses, interview questions, supplier-access checklist, measurable coverage/matching/attribution criteria and a cost-estimation worksheet. Do not launch outreach, supplier calls, account setup or implementation merely because they appear in the recommended roadmap.

REV-007 / 0.7, 2026-11-08: indexed feasibility report v1.0; added SRC-037/038, FIND-017–019, PROP-016–018, DEC-014, STG-020 and Q-024–026; updated STG-019 disposition. Version 0.6 archived intact. No confirmed requirement superseded.

## Requirement update — version 0.6: buyer language choice

Recorded: 8 November 2026 (Asia/Bahrain). This direct user clarification adds to version 0.5. It does not change supplier selection by location or authorize implementation.

| ID | Requirement | Status and source |
|---|---|---|
| REQ-014 | The buyer can choose and change the platform language independently of their location, including when the local language is unfamiliar | Confirmed Requirement; SRC-036, current user clarification |

Buyer language preference must not be inferred as a fixed consequence of country, device location, or supplier language. Changing language does not itself change the buyer's destination or supplier eligibility. An initial language suggestion can be useful, but the buyer retains the choice.

### Proposed experience and search rules

PROP-015 — Buyer language experience (Proposed details supporting confirmed REQ-014):

- Provide a visible language selector before and during shopping. Keep the buyer's selected language through the current shopping journey; longer-term account/device persistence remains a product choice.
- Use that selection for platform navigation, questions, explanations and comparison labels in supported languages. Distinguish interface language, buyer query language and the supplier's original language.
- Allow queries in the buyer's preferred language. Where a supplier needs another language, adapt the query while preserving brand names, model numbers, product identifiers, quantities and hard constraints.
- Where supplier descriptions are translated, identify them as translated, retain access to the original wording, and avoid implying that translation adds a missing specification or verified warranty.
- Preserve currency, units, delivery destination and product identity independently of display language. A language change is not a currency conversion or geographic move.
- Where a language or translation is unavailable, explain the limitation and offer available language choices without silently replacing the buyer's preference.
- Supplier checkout language depends on the supplier's supported options. Pass a preference only where the supplier supports it; explain any language change at handoff rather than promise control over an external checkout.

These are proposed behavior rules, not claims about an already selected translation service. Supported languages, translation approach, quality review and right-to-left presentation need specification before implementation.

### Contract and validation amendments

The proposed search contract now distinguishes display language, query language and supplier-request language. Record a buyer-selected display language separately from geographic search/delivery fields. Offer evidence retains the original supplier wording and, if presented, the translated text and translation status. Do not treat an unavailable translation as an empty product result.

Add later-phase acceptance scenarios: a buyer in an Arabic-speaking location chooses English; the supplier publishes in another language; the buyer changes language during an active search; a requested translation is unavailable; and checkout supports fewer languages than the platform. Expected behavior is to preserve the intended product, filters and destination while explaining language limitations. These scenarios have not been executed.

### Traceability and revision

- SRC-036: Current user message: “Language also option for buyer to change incase buyer is location where he or she doesn't understand the language.” Direct product instruction; no external technical capability claim is inferred.
- DEC-013: Buyer language selection is confirmed and independent of location. This resolves the language-choice portion of Q-003/Q-019; the supported language list remains open.
- Q-022: Which interface languages should be supported initially, and what fallback and persistence behavior should apply?
- Q-023: What translation quality and original-text presentation rules apply to specifications, warranty descriptions and checkout handoff?
- REV-006 / 0.6, 2026-11-08: added REQ-014, PROP-015, SRC-036, DEC-013 and Q-022/023; amended the proposed search contract and acceptance scenarios. No earlier language requirement superseded; language preference was previously unspecified. Version 0.5 archived intact.

## Specification stage — version 0.5

Stage ID: STG-018 — Supplier connection and search specification. Date: 8 November 2026 (Asia/Bahrain). Status: documentation stage completed; detailed specification is **Proposed**, with confirmed requirements inherited from version 0.4. This stage specifies how established solutions fit together; it does not implement or test them. Version 0.4 remains the governing research assessment except where this section explicitly adds detail.

### 1. Proposed connector coverage

| Connector family | Proposed search approach | Details to record per connected supplier |
|---|---|---|
| Shopify | Storefront product search and supported detail/variant queries | Store domain, selected API version, supported access mode, filters, markets/currencies, variant handling and traffic controls |
| WooCommerce | Store API product search, with explicit variation retrieval where needed | Store URL, enabled endpoints, access conditions, price units, filters, product/variation relationships and extensions |
| Other supplier systems | Map the supplier's supported search API to our common contract | API documentation/version, access mode, query and response mapping, limits and optional operations |
| Supplier without a usable API | Offer an installable/hosted connector only where supplier authorization and technical access allow it | Installation/support responsibility and supplier agreement; not automatically searchable until connected |

Shopify and WooCommerce are proposed initial connector families because official interfaces have already been researched, not because the user has selected a launch market or approved exclusive platform coverage. Browser navigation is not silently reintroduced as a fallback.

Shopify's documented search has pagination and a result ceiling; WooCommerce excludes variations by default and documents a variation query (SRC-032/033). Therefore, a connector should identify the purchasable variant rather than treat a variable-product summary or price range as a final offer. Supplier-local SKUs must not be treated as universal product identifiers.

### 2. Common supplier-search contract

This is a documentation contract, not an endpoint implementation. Naming, versioning and transport details remain design work.

| Operation | Minimum input | Required output behavior |
|---|---|---|
| Search offers | Query or product identifier; quantity; buyer locality/destination when needed; language; hard constraints; preferences; request deadline; page token if continuing | Offer list, applied/unsupported filters, supplier outcome, retrieval time and continuation information |
| Refresh offer | Supplier/product/variant identity, quantity and relevant destination context | Latest available fields, changes from earlier retrieval, unavailable/deleted status and timestamp |
| Quote delivery (optional) | Exact variant/quantity and required destination details | Delivery eligibility, options, quoted cost and currency, estimate expiry if supplied, or explicit unsupported/unknown status |
| Prepare checkout handoff (optional) | Chosen supplier/variant/quantity and buyer-approved context | Supported product/cart/checkout URL and handoff type; no claim that payment or order placement occurred |
| Inspect supplier capability | Connected supplier identity | Available operations, filters, regions, languages, request limits and connection state |

Quantity defaults to one only when the buyer has not specified it and the unit is clear. Preserve hard constraints separately from preferences. An unsupported hard filter must be checked against returned evidence or shown as unverified; it must not be silently ignored.

#### Offer record

Every record carries a platform supplier ID, supplier product ID, source URL, retrieval timestamp, connector/version and field-level source or provenance. Variant ID is required for a selectable variant where the supplier uses variants. A record with missing price may appear as “price unavailable,” but cannot win a price comparison.

| Field group | Proposed representation and behavior |
|---|---|
| Identity | Brand, manufacturer/model, GTIN if supplied, exact variant attributes; preserve the original supplier identifiers |
| Offer characteristics | New/used/refurbished condition, bundle quantity, seller/branch, warranty and region where known |
| Price | Decimal amount with currency and unit/pack basis; preserve original supplier value; record tax inclusion and estimate status |
| Availability | In stock/out of stock/preorder/backorder/unknown; do not infer branch inventory from online availability |
| Delivery | Eligible/ineligible/unknown for the requested destination; cost, method and estimate provenance |
| Evidence | Supplier source, observed values, retrieval time and missing/conflicting fields; distinguish supplier text from platform interpretation |
| Handoff | Product link or supported cart/checkout link, exact variant association and supported quantity |
| Confidence | Identity/attribute verification status with reasons; no invented numeric confidence score |

Use “unknown,” “unsupported,” and “not applicable” distinctly. Zero is a real amount or quantity, not a substitute for missing information. Currency conversion, if later added, must preserve the supplier currency and record rate source/time.

#### Response and pagination rules

Proposed supplier outcomes: success with offers; success with no match; partial; unsupported; timed out; rate limited; unauthorized; unavailable; invalid response. Store technical details in the research/operations evidence; present a plain explanation to buyers.

Preserve per-supplier continuation state inside a platform continuation reference. Do not assume identical sorting or pagination across suppliers. A combined page must avoid duplicate offer identities within the same search session and disclose incomplete coverage. Supplier relevance scores are not directly comparable between different search systems.

### 3. Supplier onboarding and capability record

Recommended sequence: identify supplier and domain → establish available search API/access → record capability → associate branches/Maps locations → document field mappings → review sample search/detail results → mark active or record restrictions.

Proposed connection states: discovered, connection pending, ready for validation, active, degraded, paused, disconnected. A Maps-discovered business is not automatically an active supplier.

The onboarding record includes business/domain identity, supplier contact or authorized participation evidence where relevant, API family/version, permitted operations, access mode, filters, supported languages, product categories, independent address/branch evidence, optional Maps place IDs, independently supplied delivery rules, limits, health checks and last review. Secrets, if later needed, belong in controlled credential storage; the register records references and access mode, never plaintext credentials.

### 4. Location and branch rules

Google Maps remains the selected location approach. Recommended buyer input is a chosen address/locality, with optional device location if the buyer permits it; neither device tracking nor exact-address retention is assumed.

Proposed flow: resolve buyer locality → find eligible connected suppliers → associate relevant branches → rank by appropriate proximity measure → request destination-specific delivery information for shortlisted offers. Search expansion beyond the chosen local area should be explicit and must respect any “local only” constraint.

Use a platform branch ID independently of the Maps place ID. Google documents that place IDs can change and recommends refreshing older IDs (SRC-034); revalidate on closure/move signals or failed lookup rather than treat the identifier as permanent business identity. Multiple branches can share one supplier API. A nearby branch does not establish pickup stock; record branch-level availability only when the supplier provides it.

A Maps outage should produce a location lookup status and, where possible, permit a buyer-entered locality or independently sourced supplier location path. It must not fabricate coordinates. Maps data handling continues to follow SRC-012; no location-derived indexing or unrestricted caching is approved here.

### 5. Product comparison and ranking rules

Proposed matching sequence:

1. Check reliable exact identifiers plus the requested variant.
2. Compare manufacturer/model, critical attributes, region and quantity basis.
3. Keep condition, warranty, bundle and delivery differences visible.
4. Classify as same product/variant, related variant, substitute, or insufficient evidence. Only the first category supports an unqualified like-for-like price comparison.

Example: two offers for a 256 GB phone can be grouped when identity/region agree; a 128 GB model is a different variant, even when its title is nearly identical. A two-pack cannot be treated as a single-item price without an explicit unit comparison. These are illustrative rules, not measured matching results.

Recommended ranking order: satisfy hard requirements and known destination eligibility → match the intended product → compare known total cost and buyer preferences → explain important tradeoffs. Unknown shipping must not be labelled free. A supplier's quote can remain estimated until checkout. Commercial influence and sponsored placement still require the product decision tracked in Q-011.

AI may interpret the query or explain evidence, but price arithmetic, explicit identifier checks and hard exclusions should remain traceable. This stage does not select an AI provider, model or API.

### 6. Documented validation scenarios for a later phase

These are acceptance scenarios to prepare, not completed tests or authorization to run supplier calls.

| Scenario | Expected result to verify |
|---|---|
| Same item across different API families | Comparable attributes/currency/units preserved; correct source and variant retained |
| Different size, storage, region or bundle | Distinct variant/offer treatment; no false identical-product claim |
| Search returns parent product only | Variant selection required before presenting an exact purchasable offer |
| Nearby branch with unknown stock/delivery | Proximity shown separately; no invented pickup or delivery promise |
| Supplier timeout or throttling | Other valid offers remain usable; partial coverage and supplier status recorded |
| Price/stock changes before handoff | Refresh records the change and updates the offer; no stale purchase guarantee |
| Missing or obsolete Maps place ID | Re-resolution or explicit uncertainty; supplier identity remains independent |
| Pagination/result limits | No claim of exhaustive coverage; continuation and limits preserved |

Measurable latency, accuracy and cost targets remain Q-010 project decisions. No arbitrary success percentage or supplier count is promoted to a requirement.

### 7. Stage evidence and traceability

| Source ID | Official source, accessed 2026-11-08 | Specific support and limits |
|---|---|---|
| SRC-032 | [Shopify Storefront search](https://shopify.dev/docs/api/storefront/latest/queries/search), displayed version 2026-10 | Search query, filters, pagination and ceiling; does not establish every shop's configuration |
| SRC-033 | [WooCommerce Products API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products) | Product search/filter support and explicit variation retrieval; store extensions may alter available fields |
| SRC-034 | [Google Place IDs](https://developers.google.com/maps/documentation/places/web-service/place-id) | Place ID lookup/reuse and refresh considerations; not permanent platform supplier identity |
| SRC-035 | Current user instruction: “Next and update the domcument” | Authorizes continuing documentation; does not explicitly approve every detailed proposed rule |

Earlier SRC-017/018 support contract/adapters; SRC-019 supports route distances; SRC-021/022 support optional cart/quote/handoff capabilities; SRC-023 supports standardized identity; SRC-024/025 support resilience. These sources support the underlying components. The combined specification above is research synthesis.

- PROP-011: Common operation/offer/response contract and connector family coverage, sections 1–2.
- PROP-012: Supplier onboarding, connection states and independent supplier/branch identity, sections 3–4.
- PROP-013: Comparison, ranking and uncertainty rules, section 5.
- PROP-014: Later-phase acceptance scenarios, section 6.
- FIND-015: Supplier product search must account for variant and pagination semantics; documented by SRC-032/033.
- FIND-016: Google place identifiers need lifecycle handling separate from platform supplier identity; documented by SRC-034.
- DEC-012: Editorial stage decision: retain all detailed choices as Proposed; inherit the confirmed API/Maps/location direction unchanged.
- STG-018 closeout: specification documented; source evidence added; no runtime validation performed. Q-004/005/008/009/015/016/018 now have concrete proposed rules to review, not unspecified technical inventions.
- Q-019: Which connector families, categories, countries and languages belong in the initial supported scope? Recommended starting connector research covers Shopify/WooCommerce; no launch restriction approved.
- Q-020: What offer freshness, search deadline, retention period and matching-quality targets should the product require? Values remain unselected.
- Q-021: Which proposed contract and ranking rules should become the approved product baseline, including mandatory versus optional quote/checkout support?
- REV-005 / 0.5, 2026-11-08: completed documentation stage STG-018; added PROP-011–014, SRC-032–035, FIND-015/016, DEC-012 and Q-019–021; preserved v0.4 in archive. No confirmed requirement superseded.

### Next research stage

Proposed STG-019: supplier participation and buyer journey — document onboarding responsibilities, comparison presentation, checkout handoff, purchase attribution, commission/ranking disclosure and complaint ownership using established mechanisms. This will resolve the operating boundaries around the technical flow; research and documentation remain the authorized scope.


## Research assessment — version 0.4

Research date: 8 November 2026 (Asia/Bahrain). Scope: documentation and official-source desk research only. This section governs the classification and research conclusions below; earlier versions are retained as history. The prior version is archived separately.

### Research conclusion and correction

The main engineering tasks have established solutions. They should be recorded as **integration and configuration work**, not as newly discovered unsolved problems. This review found no evidence requiring a novel technical invention for the core flow. That conclusion does not assert complete global supplier coverage or successful operation of an application that has not been built.

Current confirmed direction remains: our API connects to supplier search APIs (REQ-012); Google Maps supports the location function (REQ-013); supplier grouping follows buyer location/proximity (REQ-002); research records remain current (REQ-004). Website address extraction (REQ-003) can remain supporting evidence; Google Maps selection does not, by itself, establish that the user prohibited all website-derived information. Browser navigation is no longer the primary search architecture.

Working flow: buyer request and location → connected supplier selection → our API and supplier-specific adapters → live supplier search results → normalized offers and product matching → buyer comparison → supplier checkout where supported and consistent with the checkout boundary. The historical no-catalog-import and supplier-payment boundaries retain their recorded provenance pending original-source recovery.

### Classification policy

| Classification | Meaning | How it is used |
|---|---|---|
| Established solution — integration pending | Official documentation describes the relevant API, standard, or engineering pattern | Research the applicable interface and document its use; do not call the underlying capability unsolved |
| Project decision | Multiple established options exist, but the desired scope, policy, or behavior needs selection | Present choices when needed; do not invent a technical blocker |
| Supplier dependency | Access, fields, support, or commercial participation depends on a particular supplier | Record capability and onboarding requirements |
| Project validation | A chosen method needs compatibility checks or measurements for our platform | Keep distinct from research into whether a solution exists |
| Evidence gap | Source material or data is missing | Recover it or state the limitation |
| Genuine solution gap | Evidence demonstrates a requirement that available solutions cannot satisfy | Record the precise failed requirement and evaluated alternatives before assigning this label |

No genuine solution gap is established by this review. The absolute promise of finding every product from every supplier is not evidenced; that is a scope/coverage issue rather than proof that supplier API search lacks a solution.

### Established-solutions register: current disposition of SOL-001–012

Recommended applications below are research synthesis. The source establishes the capability or pattern; it does not automatically approve our detailed product design.

| Record | Established solution and recommended application | Classification / remaining work | Evidence |
|---|---|---|---|
| SOL-001: Different API formats | Use an adapter layer: translate our common query into each supplier format and map responses back. Describe request/result schemas, errors, pagination, authentication and versions in an API contract; OpenAPI is suitable for HTTP API documentation | Established solution — integration pending. Decide initial supplier platforms and common fields | SRC-017/018; SRC-013/014 |
| SOL-002: Suppliers without an exposed API | For supported commerce systems, connect their existing public/storefront interface or offer a supplier-installed connector exposing agreed searches. A custom supplier can implement the same contract | Established integration pattern plus supplier dependency. Choose supported platforms and participation path. A connector needs supplier installation/access; our API alone cannot create access to a closed system | SRC-017/018, SRC-013/014/022 |
| SOL-003: Nearby supplier selection | Use Places Nearby Search for geographic discovery, and route-distance/duration services when useful. Match the business/branch to an independently maintained connected-supplier identity | Established solution — integration pending. Choose location input, search radius, branch-matching rules and fallback for ambiguous matches | SRC-011/019 |
| SOL-004: Location data handling | Use Maps under its published content-handling rules; keep independently sourced supplier data and source provenance explicit. Place IDs are retainable identifiers; fetch other details as permitted | Established service with documented constraints — configuration pending. Select fields and retention by source, rather than assume all Google data may be copied indefinitely | SRC-012 |
| SOL-005: Delivery availability | Ask the supplier's commerce/cart interface for destination-specific delivery options and shipping rates; use Maps for proximity and route information | Established commerce capability, supplier-dependent integration. Decide when to request quotes and how to show unknown delivery information | SRC-021/022; SRC-019 for routing |
| SOL-006: Search without catalog imports | Route to connected suppliers using capability/location metadata, query their live product-search endpoints with filters and pagination, and expand the selected supplier group when needed | Established federated-query components; coverage and stopping rules are project decisions. Results should describe the connected suppliers actually searched | SRC-013/014/020 |
| SOL-007: Product equivalence | Use GS1 identifiers where available, plus manufacturer/model and variant attributes. Compare condition, bundle and warranty separately from product identity. Keep similar alternatives distinct from identical products | Established identification standard — mapping and data-quality validation pending. Missing or incorrect identifiers are supplier-data issues | SRC-016/023 |
| SOL-008: Price, stock and total cost | Retrieve current product details, preserve currency/unit semantics, refresh shortlisted offers, and obtain cart/delivery estimates when available. Hand off to the supplier's checkout using its supported URL/session flow | Established commerce capability — integration pending. Supplier checkout remains authoritative; estimates can change. Creating a quote/cart is an optional design path, not authorization to place an order | SRC-014/021/022 |
| SOL-009: Slow, unavailable or throttled suppliers | Aggregate selected supplier calls; apply per-supplier timeouts and concurrency limits, bounded retries with backoff/jitter, and circuit breakers. Return useful partial results with search status | Established distributed-systems patterns — configure and measure for our workload. Avoid unbounded retries and do not retry purchases as if they were read-only searches | SRC-020/024/025; SRC-015 |
| SOL-010: Access and supplier onboarding | Use the API's documented access mode; public reads do not always need a merchant token, while protected operations need the appropriate authorization and scopes. Record connection permissions and capabilities | Established access mechanisms plus supplier dependency. Do not assume every supplier requires the same credentials or that Admin API tokens are interchangeable with Storefront access | SRC-015/022/026 |
| SOL-011: Missing early research | Preserve the available evidence and import the original stages when obtainable; reconcile against direct user corrections | Evidence gap. No technical invention is needed to maintain the register | SRC-001–006; this document's update procedure |
| SOL-012: Scope, ranking, complaints and commercial boundaries | Write explicit product policies, supplier participation rules and checkout responsibilities. Established APIs support portions of the journey; policy choices still belong to the product owner | Project decisions and supplier arrangements. No documented payment, refund, commission or legal policy is approved by this research | Q-003, Q-007, Q-011–013; SRC-021/022 establish commerce capabilities only |

### Additional established approaches

**Cost control.** Google Maps publishes usage-based billing by service/SKU; field selection, request volume and the chosen operations affect costs (SRC-027/028). Use a workload-based estimate: Maps billable events by SKU + supplier/API charges + hosting/network operations + any model calls used by the eventual design. Calculate low/base/high scenarios from explicit traffic and supplier-count assumptions. Selective supplier querying and measured request budgets are ordinary configuration work. No monetary estimate is issued because traffic, operations and supplier charges are not yet specified. Budget alerts provide visibility; they should not be assumed to be a hard spending cap.

**Language and vocabulary differences.** Language analyzers and search-time synonyms are established search techniques (SRC-029/030). For this platform, a recommended inference is to preserve exact product/model identifiers, translate or expand the buyer's query only where needed, and use supplier language/filter capabilities. These sources do not mean we should import supplier catalogs or build a central product index. Supplier search behavior and multilingual relevance require project validation.

**Product matching boundaries.** GTIN identity does not prove the supplier's entry is correct, that an offer is genuine, or that warranties and bundles are identical. The solution is to combine identifier and attribute checks, retain evidence and mark uncertainty, rather than present similarity as certainty. Category-specific rules are normal configuration; a universal matching-accuracy claim requires evidence.

### Recommended documentation specification

The following is the proposed common contract for later design review, not code or a finalized implementation.

- Search request: buyer query, exact identifiers if provided, category/attributes, destination or locality, language, quantity, filters, pagination and request deadline.
- Offer: supplier and branch IDs; supplier product/variant IDs; GTIN/manufacturer model where provided; title and variant attributes; condition/bundle; price, currency and unit; stock; destination eligibility; shipping/tax estimates with known/unknown status; source URL; retrieval timestamp; checkout handoff capability.
- Response status: successful/empty/partial/unsupported/timed out/rate limited/unauthorized; distinguish no match from supplier failure. Include searched-supplier coverage and applied filters.
- Supplier capability record: platform/API version, endpoint, access mode, supported operations and filters, languages, categories, independently supplied branches/delivery rules, pagination, request limits, connection health and source provenance.
- Data boundaries: independent supplier records, licensed Maps content, short-lived offer results, and research evidence each need their own documented retention rules. None implies permission to import a supplier catalog.
- Optional operations: product detail refresh, delivery quote and supplier checkout URL. Describe unsupported operations explicitly rather than invent missing data.

OpenAPI describes a contract; it does not make supplier interfaces identical. The adapter provides that translation. The contract should preserve important differences instead of hiding them.

### Current open-question disposition

This table updates the historical Q register. A topic may have an established solution while still needing configuration or a product choice.

| Existing question | Current classification / next document action |
|---|---|
| Q-001 | Evidence gap: recover Stages 1–13 or confirm recap-only requirements |
| Q-002 | Resolved as to primary method by REQ-012; browser fallback remains a product decision |
| Q-003 | Project decision: target supplier platforms, launch markets, languages, categories and services |
| Q-004 | Established location services; decide buyer input, precision, radius, expansion and retention |
| Q-005 | Established location/branch handling plus supplier data; specify address provenance and delivery eligibility |
| Q-006 | Established access mechanisms; document supplier-specific modes and limits rather than treat access as an unsolved invention |
| Q-007 | Project decision constrained by data-source rules: define permitted offer retention and no-catalog boundary |
| Q-008 | Established identifiers and matching techniques; specify category/variant rules and validation examples |
| Q-009 | Established product/cart/quote APIs; record supplier support, unknown-field display and freshness rules |
| Q-010 | Established orchestration and billing methods; choose service targets and produce workload-based measurements later |
| Q-011 | Product decision: ranking, commission influence and disclosure |
| Q-012 | Product/supplier operating decisions: checkout, attribution and complaints; historical requirements still need source recovery |
| Q-013 | Product decision: readiness criteria; no implementation approval inferred |
| Q-014 | Partial evidence recovery: SRC-011–030 provide independent official support for several claims; original opaque citation targets remain unresolved |
| Q-015 | Established Places/location capabilities; configure branch/domain matching and missing-place handling |
| Q-016 | Established geographic/routing capabilities; choose distance vs travel time and buyer-input behavior; supplier commerce data handles delivery |
| Q-017 | Service capabilities, billing framework and policy sources researched; select operations/fields and calculate usage before quoting cost |
| Q-018 | Established adapter, API-contract and access patterns; select supported supplier platforms and onboarding paths |

### New evidence/source register

All sources accessed on 8 November 2026. These are primary publisher documents. Unless stated, these are living pages; no publication date or fixed version is inferred. Evidence verification is at documentation level, not a production integration test. Existing SRC-011–016 remain linked in version 0.3 below.

| ID | Source | Claim supported / limits |
|---|---|---|
| SRC-017 | [Microsoft: adapter/anti-corruption layer](https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer) | Established translation boundary between differing systems; pattern does not require Azure hosting |
| SRC-018 | [OpenAPI Initiative: specification explained](https://learn.openapis.org/specification/) | Contract documentation for requests, schemas, responses and security; no supplier compatibility guarantee |
| SRC-019 | [Google: Routes API](https://developers.google.com/maps/documentation/routes) and [route matrix location inputs](https://developers.google.com/maps/documentation/routes/specify_location-rm) | Routing and matrix capabilities, including place/address inputs; not supplier shipping eligibility |
| SRC-020 | [Microsoft: gateway aggregation](https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation) | Existing approach for dispatching multiple backend requests and aggregating results; not proof of our search recall |
| SRC-021 | [Shopify: Cart](https://shopify.dev/docs/api/storefront/latest/objects/Cart), displayed API version 2026-10 | Cart costs, delivery groups and checkout URL; costs are estimated and can change |
| SRC-022 | [WooCommerce: Store API](https://developer.woocommerce.com/docs/apis/store-api/), v1 namespace | Public product/cart/checkout endpoints, cart shipping rates and access limitations; store configuration still matters |
| SRC-023 | [GS1: GTIN Management Standard](https://ref.gs1.org/standards/gtin-management/), release 1.1, September 2023 | Standardized identification/change rules; not verification of each supplier's data |
| SRC-024 | [Microsoft: circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker) | Established handling of persistent downstream faults; thresholds remain workload-specific |
| SRC-025 | [AWS: timeouts, retries and backoff with jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/) | Established transient-failure handling and retry cautions; no platform benchmark supplied |
| SRC-026 | [Shopify: API reference](https://shopify.dev/docs/api/storefront/latest) and [app authentication](https://shopify.dev/docs/apps/build/authentication-authorization) | API-specific access modes; app-auth page covers Admin API and explicitly distinguishes other APIs. Do not apply its header/token rules blindly to Storefront |
| SRC-027 | [Google Maps pricing overview](https://developers.google.com/maps/billing-and-pricing/overview) | Usage/SKU billing and monitoring; exact project charges require a workload |
| SRC-028 | [Google Places usage and billing](https://developers.google.com/maps/documentation/places/web-service/usage-and-billing) | Field masks and selected features affect billing; price information must be refreshed when estimating |
| SRC-029 | [Elastic: language analyzers](https://www.elastic.co/docs/reference/text-analysis/analysis-lang-analyzer) | Established language-specific text processing; not evidence every supplier API exposes it |
| SRC-030 | [Elastic: search with synonyms](https://www.elastic.co/docs/solutions/search/full-text/search-with-synonyms) | Established vocabulary expansion; supplier applicability is a separate design choice |
| SRC-031 | Current chat user correction: “all these problem … they're been solves already” and request to research/update | Authority for correcting the register's framing; technical evidence comes from sources above |

### Findings, decisions, supersession and revision

- FIND-012: API normalization, aggregation, resilience, geographic lookup/routing, product identifiers and commerce/cart handoff each have documented standards, patterns or product interfaces. Classification: established approaches, with project integration pending. Evidence: SRC-011–030.
- FIND-013: Shipping-rate and checkout-handoff mechanisms are already documented by major commerce platforms; these were underrepresented in version 0.3. Evidence: SRC-021/022. Supplier-specific support remains a dependency.
- FIND-014: Service billing and content-use constraints are published, so these are selection/configuration matters. Actual costs depend on the intended workload. Evidence: SRC-012/027/028.
- DEC-010: Confirmed documentation instruction: distinguish established solutions from actual unresolved solution gaps, following SRC-031. The user has not adopted every recommended service or detailed contract field.
- DEC-011: Research classification decision: replace generic “unsolved difficulty” framing for SOL-001–010 with the dispositions in this section. Missing measurements mean project validation pending, not lack of an established solution.
- SUP-013: Earlier framing that supplier API translation, location lookup, product identity, throttling and freshness are inherently unsolved is superseded by the established-solutions register. Preserve the former wording only as history.
- REV-004 / 0.4, 2026-11-08: added SRC-017–031, FIND-012–014, DEC-010/011 and SUP-013; researched established solutions; reclassified all SOL records and Q-001–018; documented the proposed common contract and normal integration/decision tasks. Original v0.3 preserved in archive. No application code, accounts, API keys, supplier calls, purchases or benchmarks were created.

### Process amendment for future research stages

Before labelling anything an unsolved problem, search official standards, provider documentation and existing engineering patterns. Record the existing solution, applicability, selected or recommended use, supplier dependency and remaining configuration. Use “genuine solution gap” only with evidence that evaluated solutions fail a specific requirement. Continue to preserve superseded decisions, source provenance and the distinction between researched capability and tested implementation.

Next documentation work is selection and specification: initial supplier connector coverage, common search contract, location/branch rules, product comparison rules, and operating policies. It is not a search for a new invention for each routine integration task.

## Historical research updates and original baseline

The sections below preserve versions 0.1–0.3. Read them with the current classifications and corrections above. Their references to pending validation, missing stages and recap-only requirements remain relevant; any generic “unsolved” framing or superseded primary search method does not govern the current design.


## Research update — version 0.3: practical responses to remaining difficulties

Research date: 8 November 2026. Scope: desk research against official Google Maps, Shopify, WooCommerce, and GS1 documentation. No software, credentials, supplier connections, or tests were created. User direction: investigate difficulties and find solutions. Proposed responses below are research recommendations; they are not new confirmed requirements.

### New evidence register

| ID | Official source and version | Supported finding / limitation |
|---|---|---|
| SRC-011 | [Google Nearby Search (New)](https://developers.google.com/maps/documentation/places/web-service/nearby-search), accessed 2026-11-08 | Supports searching by area and place types, with requested fields. This locates businesses, not their product inventory or authorized supplier API connections |
| SRC-012 | [Google Places policies](https://developers.google.com/maps/documentation/places/web-service/policies), accessed 2026-11-08 | Describes storage exceptions, attribution, and use restrictions. Place IDs can be retained; other content requires the applicable permitted handling. Maps results cannot simply be copied into an unrestricted permanent supplier directory |
| SRC-013 | [Shopify Storefront search](https://shopify.dev/docs/api/storefront/latest/queries/search), displayed version 2026-10, accessed 2026-11-08 | Provides query-string product search, filters, pagination, and a 1,000-result ceiling. Establishes a supported interface, not compatibility with every supplier |
| SRC-014 | [WooCommerce Products API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products), accessed 2026-11-08 | Supports search and category, attribute, price, and stock filters. Published product visibility and variation handling must be considered |
| SRC-015 | [Shopify Storefront API reference](https://shopify.dev/docs/api/storefront/latest), accessed 2026-11-08 | Distinguishes buyer traffic from limited automated traffic; public availability does not imply unlimited automated requests |
| SRC-016 | [GS1 GTIN explanation](https://support.gs1.org/support/solutions/articles/43000734095-how-do-gs1-gtins-and-barcodes-work-), modified 2024-08-30, accessed 2026-11-08 | GTIN identifies a product; useful as one matching signal. Does not establish completeness or correctness of supplier identifiers, offer condition, or warranty |

### Difficulty-to-response register

These are design inferences based on the cited capabilities and the current requirements. “Supported approach” means a documented capability exists; it does not mean the full platform problem has been solved.

| ID / difficulty | Proposed response | Evidence / status | What closes the remaining gap |
|---|---|---|---|
| SOL-001: Different supplier API formats | Define one platform search request/result format, with a connector translating each supported commerce API into it. Include supplier/product/variant IDs, source URL, currency, price, stock, retrieval time, and explicit unknown fields | Supported approach; SRC-013/014 show different interfaces. Translation design is an inference | Inspect representative supplier APIs and verify correct query/result translation; no tests performed |
| SOL-002: Suppliers without search APIs | Record connection capability during onboarding. Offer a supplier-installed connector exposing agreed search operations; initially include only suppliers with working permitted connections. Browser fallback needs a separate product decision | Proposed participation solution; no evidence that all suppliers can or will support it | Determine supported platforms and willingness to install/connect. Our API cannot create remote access by itself |
| SOL-003: Locating nearby suppliers | Use Maps for business/location lookup; match a place to a connected supplier using independently supplied website/domain, branch information, and confirmation where ambiguous | Maps capability supported by SRC-011; identity matching is proposed | Assess duplicate/absent businesses, branch matching, online-only suppliers, and buyer location inputs; Maps discovery alone does not establish a searchable supplier |
| SOL-004: Location-data persistence | Keep independently obtained supplier records distinct from licensed Maps content; retain permitted identifiers and fetch/display Maps details under applicable rules | SRC-012; supported policy constraint, proposed data arrangement | Review intended fields and uses against applicable terms; no blanket permission for permanent Maps-data copying is assumed |
| SOL-005: Delivery eligibility | Obtain destination eligibility and shipping quotes from supplier APIs or supplier-maintained delivery rules; use distance for proximity only | Proposed response; SRC-011 supports location search, not destination-specific shipping guarantees | Establish each supplier's delivery interface/rules, handling unavailable quotes without claiming confirmed delivery |
| SOL-006: Finding products without catalog imports | Route by independently sourced supplier capabilities and location, search live, broaden eligible supplier groups if results are weak, and state searched coverage | Supported search primitives SRC-013/014; completeness strategy proposed | Compare against a known set of relevant offers. Complete global recall remains unproven |
| SOL-007: Correct product comparison | Match GTIN where reliable, then brand/manufacturer model and exact variant attributes. Keep condition, bundle, region, warranty, and missing identifiers explicit; separate uncertain matches | SRC-016 supports GTIN identity; comparison rules proposed | Evaluate a labeled set of identical products, variants, and substitutes. AI similarity alone is insufficient evidence of identity |
| SOL-008: Current price, stock, and full cost | Timestamp returned offers, retain original currency/price representation, recheck selected offers before handoff, and mark shipping/tax/installation unknown until supplier evidence is available | SRC-014 supports price/stock filtering; refresh/full-cost method proposed | Supplier-specific checks and price-change scenarios; a refreshed price is not a reservation or checkout guarantee |
| SOL-009: Speed, cost, throttling, and outages | Query selected suppliers concurrently within supplier-specific limits; use deadlines, bounded retries, progressive results, and connection-health records. Limit Maps fields and expand searches deliberately | SRC-015 supports automated-traffic constraints; SRC-011 supports field selection. Orchestration is proposed | Measure first-result/completion time, request volume, throttling, failure behavior, and cost. No commercial cost or speed claim is established |
| SOL-010: Supplier authorization | Document each supplier's permitted API use, authentication, available operations, and restrictions before marking the connection active | Proposed operating requirement; SRC-015 highlights traffic controls | Actual supplier connection details and applicable usage terms; standards documentation alone is insufficient |
| SOL-011: Missing historical research | Import original stage material if obtainable and reconcile it with the latest direct user corrections | Documentation process exists; source recovery outstanding | Recover Stages 1–13 or obtain explicit confirmation of recap-only requirements; research cannot reconstruct absent evidence as fact |
| SOL-012: Scope, commercial rules, complaints, and checkout responsibilities | Write explicit product decisions using Q-003, Q-007, Q-011–013 as the checklist; research options before requesting unresolved choices | Business/product choices, not solved by selecting an API | Product-owner decisions and supplier arrangements; no payment, complaint, ranking, or legal workflow is finalized here |

### Findings, questions, and revision impact

- FIND-008: Primary documentation now verifies that product-search interfaces exist for Shopify and WooCommerce (SRC-013/014). This strengthens FIND-001 but does not establish universal supplier compatibility.
- FIND-009: Google Maps provides a supported nearby-business discovery method (SRC-011). Product availability, supplier identity matching, and destination-specific delivery remain separate questions.
- FIND-010: Google Places data-handling rules constrain the supplier-directory design (SRC-012). The location selection remains REQ-013; the storage design must account for the chosen service's rules.
- FIND-011: GS1 provides a documented product identity signal (SRC-016). Accurate cross-supplier offer matching still requires variant and offer-condition validation.
- Q-015–018: Research responses now exist as SOL-001–005/010, but these questions remain open pending supplier-specific details and decisions. Q-017 is partially researched on service capabilities and handling rules; exact usage cost and service selection are not resolved.
- Q-008–010: Research responses SOL-006–009 are documented; no measurements or matching validation have been performed. Do not close these questions as solved.
- DEC-009: Editorial evidence decision: record capabilities as verified at documentation level, proposed solutions separately, and operational success as unvalidated. No new product requirement adopted.

REV-003 / 0.3, 2026-11-08: added official-source research SRC-011–016, proposed responses SOL-001–012, findings FIND-008–011, and question dispositions. Earlier statements that no external verification was performed apply only to the initial version 0.1 consolidation. Search/API and Maps corrections in version 0.2 remain governing. Next documentation priority: define the common supplier-search contract and supplier capability/onboarding checklist, then specify matching and validation criteria. Implementation remains outside this task.

## Current corrections — version 0.2

These direct user clarifications supersede conflicting descriptions in the historical version 0.1 sections below. Those sections are retained as the research baseline, not as the current search architecture.

| ID | Current requirement | Authority / source | Effect |
|---|---|---|---|
| REQ-012 | Design our platform API to connect to supplier search APIs | Confirmed Requirement; current chat user: “We design the APi to connect to supplier search APi” | Replaces human-like browser interaction as the primary search direction in REQ-001 and DEC-002; API grouping is no longer merely an optional alternative at this architectural level |
| REQ-013 | Use Google Maps for the location function | Confirmed Requirement; current chat user: “Location can be done through google map” | Updates the website-only location framing in REQ-003; the role of website addresses as supporting evidence remains unresolved |

Current conceptual flow: buyer request → location-based supplier selection using Google Maps → our platform API → supplier search APIs → returned offers → comparison. This is a product direction, not an implemented or validated integration.

Google Maps is the selected location approach. Exact services, supplier identification, address matching, buyer-location input, distance calculations, and any delivery-area checks have not yet been researched or selected. The user's selection does not establish that Maps contains every supplier or that proximity proves delivery availability. No current Google product capabilities, pricing, or terms were verified for this documentation update.

| Decision ID | Recorded | Decision | Consequence |
|---|---|---|---|
| DEC-007 | 2026-11-08 | User clarified that our API connects to supplier search APIs | Supersedes DEC-002 only as to the primary search mechanism; location grouping remains current. PROP-001 is adopted for supplier-search API connectivity; browser fallback is undecided |
| DEC-008 | 2026-11-08 | User selected Google Maps for location | REQ-013 governs location direction; website address extraction is no longer the sole prescribed location method |

| Supersession ID | Previous direction | Replacement |
|---|---|---|
| SUP-011 | Human-like browser interaction as primary search method, REQ-001 | Our API connects to supplier search APIs, REQ-012; no browser fallback approved |
| SUP-012 | Website-derived addresses as the sole location approach, REQ-003 | Google Maps location approach, REQ-013; supporting website evidence role to be clarified |

Question updates: Q-002 is resolved at the architectural level by REQ-012; supplier-specific interfaces and fallback remain open. Q-005 remains open for address types and delivery eligibility, with Google Maps now the selected location approach. Q-006 and Q-010 should focus on supplier APIs rather than presume browser-based search.

| New question | Required outcome |
|---|---|
| Q-015 | Define how Google Maps will identify and locate suppliers, how identities/branches are matched, and what happens when a supplier is missing or a location is ambiguous |
| Q-016 | Define buyer-location entry and consent, geographic grouping, distance versus travel-time needs, and separately sourced delivery eligibility |
| Q-017 | Research the appropriate Google Maps services, current access requirements, costs, permitted data use/storage, and refresh rules before selecting integration details |
| Q-018 | Define supplier search API onboarding, authentication, query/result normalization, and handling of suppliers without a usable search API |

Revision entry REV-002 / 0.2, 2026-11-08: recorded direct user corrections REQ-012/013, DEC-007/008, SUP-011/012; updated the governing conceptual flow and question dispositions. Documentation only; no integration implemented or tested. The stage/source coverage limitations recorded in version 0.1 still apply.

Document status: Initial consolidation; source coverage incomplete.

Purpose: Maintain one traceable record of requirements, research, decisions, corrections, and unanswered questions. This document is documentation only. It neither authorizes implementation nor claims that proposed experiments have been performed.

## 1. Authority, scope, and source coverage

The product owner is the user. The research custodian is the assistant or researcher updating this register. User corrections take precedence over earlier assistant proposals. A research finding can challenge feasibility, but cannot silently replace a user requirement.

Primary conversation: [Search Arbitrage Methods](chatgpt-conversation://6af0913c-5cdc-83ed-b036-e337a55a524a).

The conversation was retrieved on 8 November 2026 using `read_thread`, with ten turns requested and the maximum supported message length. The returned page contained five turns, reported no older cursor, and included Stage 14 plus later discussion. This does not establish that the full original conversation contained only these turns. No uploaded research reports were available.

| Research segment | Available evidence | Consolidation status |
|---|---|---|
| Stages 1–13 | No original stage text returned; later assistant recap mentions earlier corrections | Missing; do not reconstruct stage titles or findings from inference |
| Stage 14: Global Federated Supplier Search — Performance, Scalability and Cost | Complete returned assistant text | Incorporated as proposals, reported claims, and unperformed test plans |
| API grouping discussion | Direct user suggestion and assistant response | Incorporated; later website-search clarification governs |
| Website search and location grouping | Direct user clarification and assistant response | Incorporated; direct requirements distinguished from recommendations |
| Website-derived supplier addresses | Direct user clarification and assistant response | Incorporated |
| Research-record request | Direct user request and assistant retrospective summary | Incorporated; recap-only requirements remain provisional |
| Stage 15: AI Search Accuracy and Universal Product Matching | Announced as next research in Stage 14 | Planned, not evidenced as completed |

No new external research or source verification was performed for this consolidation. Historical citation tokens are preserved as retrieval leads, not treated as usable source URLs or independently verified evidence.

## 2. Status and identification rules

| Status | Meaning |
|---|---|
| Confirmed Requirement | Explicit direction in an available user message |
| Reported Prior Requirement — Needs Confirmation | Earlier assistant says the user decided this, but the original user statement is unavailable |
| Research Finding — Reported | Claim in retrieved research; verification state must be stated separately |
| Proposed | Recommendation without explicit user adoption |
| Needs Verification | Evidence or operational validity is unresolved |
| Superseded | Earlier direction replaced or narrowed; retained with replacement link |
| Planned | Research topic or experiment not shown as completed |

Use stable identifiers: REQ requirements, PROP proposals, SUP superseded items, DEC decisions, SRC sources, FIND findings, Q questions, STG stages, REV revisions. Never reuse an identifier. Preserve original wording or a faithful excerpt, source/message ID, current status, and change reason. Product authority and technical evidence are separate: a requirement can be confirmed while its feasibility remains untested.

## 3. Current product baseline

The confirmed search experience is an AI shopping assistant that accesses supplier websites, opens their search functions, and enters the buyer's query. Suppliers are grouped by location or proximity to the buyer. Supplier addresses are retrieved from their websites. Research records must be retained and adjusted as work continues.

The broader working direction described in the conversation is on-demand supplier search, comparison on the platform, and supplier checkout, without importing supplier catalogs. Those broader boundaries are retained below with their actual provenance; several are only available through assistant statements and need recovery of the original user decisions.

Conceptual flow, not an implementation specification:

Buyer request and location → select location-relevant suppliers → search supplier websites → retrieve offers → compare offers → supplier checkout (checkout boundary reported, not directly confirmed in returned user text).

## 4. Requirements register

| ID | Requirement | Status / authority | Source | Verification or boundary still needed |
|---|---|---|---|---|
| REQ-001 | Search directly on supplier websites by opening search and entering what the buyer wants, like a person visiting the site | Confirmed Requirement | SRC-003, user | Reliability and access conditions across different websites remain untested |
| REQ-002 | Group suppliers/websites according to location or closeness to the buyer; use location in search | Confirmed Requirement | SRC-003, user | Define proximity, buyer-location input, delivery eligibility, and expansion rules |
| REQ-003 | Retrieve supplier addresses from supplier websites | Confirmed Requirement | SRC-004, user | Define address types, missing-address handling, and verification |
| REQ-004 | Maintain research records and adjust them as research continues | Confirmed Requirement | SRC-005, user | Apply the update procedure in section 12 |
| REQ-005 | Produce a living register covering requirements, supersession, decisions, evidence, questions, and revisions; documentation only | Confirmed Requirement | SRC-006, current user request | No application development authorized by this document |
| REQ-006 | Do not import supplier product catalogs; products remain with suppliers | Reported Prior Requirement — Needs Confirmation | SRC-001, SRC-003 assistant, SRC-005 recap | Recover original instruction; clarify temporary results, cache, and retention boundary |
| REQ-007 | Buyer reviews/comparisons occur on our platform; supplier takes payment, with redirect when buyer is ready to pay | Reported Prior Requirement — Needs Confirmation | SRC-003 assistant; SRC-005 recap | Recover original instruction and define checkout handoff |
| REQ-008 | Retain supplier connection/capability metadata rather than a central product index | Reported Prior Requirement — Needs Confirmation | SRC-005 recap | Define allowed metadata and relationship to REQ-006 |
| REQ-009 | Complaints and supplier accountability are supported; platform does not reverse supplier payments | Reported Prior Requirement — Needs Confirmation | SRC-005 recap | Recover original decision; operating responsibilities unresolved |
| REQ-010 | Fraud response includes supplier removal and pursuit of legal action where justified | Reported Prior Requirement — Needs Confirmation | SRC-005 recap | Recover original decision; no legal mechanism selected |
| REQ-011 | Complete research and consolidated documentation before implementation | Reported Prior Requirement — Needs Confirmation for historical scope; current work is documentation only under REQ-005 | SRC-001, SRC-005 recap, SRC-006 | Define completion and approval criteria for any later implementation |

## 5. Proposals register

These ideas remain available for research and must not be presented as approved design choices.

| ID | Proposal | Source | Dependencies / evaluation needed |
|---|---|---|---|
| PROP-001 | Use authorized direct/API search connectors alongside website interaction where appropriate | SRC-002, SRC-003 | Confirm whether acceptable as equivalent behavior under REQ-001; supplier support and permission |
| PROP-002 | Group supplier capabilities by category, brand, geography, and supported operations; allow overlapping groups | SRC-002 | Coverage, taxonomy mapping, automatic discovery accuracy |
| PROP-003 | Search progressively in supplier waves, show partial results, and recheck shortlisted offers | SRC-001 | Define budgets, stopping criteria, fairness, freshness, and incomplete-result presentation |
| PROP-004 | Maintain connection health, permitted access, performance, and capability metadata | SRC-001, SRC-003 | Data scope, refresh intervals, and supplier onboarding model |
| PROP-005 | Distinguish registered address, shop, warehouse, branches, delivery region, and online-only service coverage | SRC-004 | Evidence hierarchy and eligibility rules |
| PROP-006 | Read structured location data first, then visible pages; mark absent/conflicting locations unverified; permit supplier correction and periodic rechecks | SRC-004 | Methods, confidence thresholds, and permitted fallback sources |
| PROP-007 | Offer Local only, Worldwide, and Best overall deal search preferences | SRC-003 | User adoption and ranking definitions |
| PROP-008 | Save verified website-search methods and detect layout changes through capability profiling | SRC-003 | Maintenance burden and recovery behavior |
| PROP-009 | Use AI for intent, ambiguous matching, and explanations; use conventional software for routine routing and validation | SRC-001 | Compare reliability and cost; no technology selection finalized |
| PROP-010 | Compare specifications, full cost, stock, warranty, delivery, and suitability rather than price alone | SRC-001–003 | Product equivalence, evidence completeness, ranking rules |

## 6. Superseded and narrowed proposals

“Reported superseded” means the transition appears only in an assistant recap. It is preserved without inventing the absent original proposal or user approval.

| ID | Earlier direction | Current replacement / qualification | Evidence and confidence |
|---|---|---|---|
| SUP-001 | API grouping as the primary framing of discovery | Website interaction and location grouping govern REQ-001/002. API alternatives remain PROP-001, not prohibited or approved universally | Direct sequence SRC-002 → SRC-003; narrowed, not wholesale rejection of APIs |
| SUP-002 | Import supplier catalogs | On-demand supplier search, REQ-006 | Reported superseded in SRC-005; original exchange missing |
| SUP-003 | Build a central product index | Supplier connection/capability metadata, REQ-008 | Reported superseded in SRC-005 |
| SUP-004 | Search all suppliers for every request | Location grouping, REQ-002; progressive selection PROP-003 | User confirms location grouping; “search all” baseline reported in SRC-005 |
| SUP-005 | Require manual supplier-location entry | Retrieve address from website, REQ-003 | Replacement directly confirmed in SRC-004; old baseline known from recap |
| SUP-006 | Restrict searching to APIs only | Human-like supplier website search, REQ-001 | Direct clarification SRC-003; API-only old baseline reported in SRC-005 |
| SUP-007 | Handle buyer payments on the platform | Supplier payment and checkout handoff, REQ-007 | Reported superseded in SRC-005 |
| SUP-008 | Platform refund processing | Complaint handling/accountability, REQ-009 | Reported superseded in SRC-005; refund-event visibility is not refund execution |
| SUP-009 | Removal as the only fraud response | Reported legal escalation where justified, REQ-010 | Reported superseded in SRC-005 |
| SUP-010 | Begin development planning before research consolidation | Research/documentation first, REQ-011; current scope REQ-005 | Historical transition reported in SRC-005; current documentation boundary explicit |

## 7. Decision log

Dates below are the consolidation date, not invented historical decision dates. Order follows the available conversation. Owner of confirmed product decisions: user.

| ID | Recorded | Decision / transition | Basis and rationale | Effect / unresolved alternatives |
|---|---|---|---|---|
| DEC-001 | 2026-11-08 | Preserve API grouping as an explored idea, not the sole architecture | SRC-002 user suggestion followed by SRC-003 clarification | PROP-001/002 remain candidates; SUP-001 |
| DEC-002 | 2026-11-08 | Adopt website-search behavior and location grouping as confirmed requirements | Explicit SRC-003 user wording | REQ-001/002; detailed routing and connector choice unresolved |
| DEC-003 | 2026-11-08 | Treat website-derived supplier addresses as required | Explicit SRC-004 user wording | REQ-003; extraction/verification methods remain proposals |
| DEC-004 | 2026-11-08 | Consolidate and maintain a living research register | SRC-005 user request plus SRC-006 | REQ-004/005; this document is the initial baseline |
| DEC-005 | 2026-11-08 | Keep recap-only requirements provisional pending original evidence | Documentation provenance rule used in this consolidation | REQ-006–011 are retained but not promoted to directly confirmed history |
| DEC-006 | 2026-11-08 | Do documentation only in this task | Explicit SRC-006 | No software, supplier integrations, or experiments implemented |

DEC-005 is an editorial evidence-classification decision, not a change to the product owner's intended requirements.

## 8. Evidence and source register

All conversation sources below belong to the linked conversation in section 1, except SRC-006. Message IDs locate evidence if a later export becomes available. Retrieval date for SRC-001–005: 2026-11-08. External sources were not opened during this consolidation.

| ID | Source locator | Evidence supplied | Limits |
|---|---|---|---|
| SRC-001 | Stage 14 assistant message `9eba09ba-81dc-43b1-acab-35b4a37989d6` | Federated search proposals, performance reasoning, experiment plan, Stage 15 announcement | Assistant research narrative; no benchmark results or resolvable external URLs returned |
| SRC-002 | User `e84962db-1bd2-4620-87cf-151b64cb3a7a`; assistant `e28fa729-82ed-4d7c-8cb4-557f48bf724a` | User: “Discovering product can be done through API”; assistant capability-grouping proposal | User suggestion does not adopt every recommendation in response |
| SRC-003 | User `d3751571-2030-4802-951e-b4e2961c9cf0`; assistant `570d754c-1590-4733-9da2-90244c3ddbaa` | Explicit search-on-supplier-website and buyer-location grouping requirements; proposed operating flow | Assistant extensions are not automatically user requirements |
| SRC-004 | User `59f1d948-8430-4b9e-9ca1-58bb5e2b5e2a`; assistant `4417924e-daf2-4e90-a868-90f64a625aef` | User: “The supplier address will be retrive from the website”; location-discovery proposals | No sample supplier websites or extraction results supplied |
| SRC-005 | User `9e1819d7-a13f-4c9f-a25e-06d188460d8d`; assistant `192a48d4-614c-4105-ac03-e4ff136c503c` and `92114b58-b29a-46ed-9375-25305c3d72de` | Research-record request, retrospective correction table, proposed update process | Original historical decisions behind recap unavailable; claimed memory is not independently accessible evidence |
| SRC-006 | Current task user request, 2026-11-08 | Required document contents and documentation-only scope | Does not resolve outstanding product details |
| SRC-007 | External leads embedded in SRC-001 | Shopify, WooCommerce, OpenAI, and automated traffic claims | Citation tokens only: `turn673101search3`, `1`, `6`, `4`, `2`, `8`; exact URLs and cited versions unresolved |
| SRC-008 | External leads embedded in SRC-002 | Shopify/WooCommerce search and filtering claims | Tokens `turn242119search0`, `3`, `4`, `6`; exact URLs/versions unresolved |
| SRC-009 | External leads embedded in SRC-003 | Browser interaction capability and RFC 9309 discussion | Tokens `turn276178search2`, `9`, `0`; original pages unresolved; do not infer access permission from technical capability |
| SRC-010 | External leads embedded in SRC-004 | Google LocalBusiness and Schema.org location claims | Tokens `turn346090search0`, `1`; exact pages unresolved |

### Findings and verification state

| ID | Recorded finding | Evidence | Verification state / practical limit |
|---|---|---|---|
| FIND-001 | Earlier research reports supplier-side APIs can support product search | SRC-001/002, SRC-007/008 | Reported; specific suppliers, permissions, API versions, and fields unverified |
| FIND-002 | Earlier research reports browser tools can open pages, fill search boxes, and read results | SRC-003, SRC-009 | Reported; no evidence of reliable operation across target suppliers |
| FIND-003 | Earlier research reports websites may expose structured address data | SRC-004, SRC-010 | Reported; availability and accuracy for actual suppliers unverified |
| FIND-004 | Broad supplier selection can miss products without catalog imports | SRC-001/002 reasoning | Research risk identified; recall has not been measured |
| FIND-005 | Search latency, scale, accuracy, and cost remain unresolved | SRC-001 | No production benchmark supplied; global feasibility is not established by interface availability |
| FIND-006 | Illustrative response times were 0.4, 1.2, and 4.5 seconds, totaling 6.1 sequentially | SRC-001 | Explicitly hypothetical; not performance evidence or a target |
| FIND-007 | 100,000 suppliers × 10,000 simultaneous buyers illustrates one billion requests if every supplier is queried | SRC-001 | Arithmetic scenario only; not network size, demand forecast, or load-test result |

For every new external source, record: stable SRC ID, title, author/publisher, exact URL or file/page, publication/version date if known, access date, supporting excerpt or faithful paraphrase, supported claim IDs, applicability, limitations, and verification result. A citation token alone is an unresolved lead. Do not mark it verified until the underlying source is retrieved and checked.

## 9. Research-stage register and planned validation

| ID | Stage / topic | Status | Outcome and next evidence |
|---|---|---|---|
| STG-001 | Stages 1–13 recovery | Needs Verification | Obtain original messages/reports; map each stage to requirements, decisions, and sources |
| STG-014 | Performance, scalability, and cost | Research narrative captured; validation incomplete | Supplier selection and progressive search proposed; latency/cost/coverage unmeasured |
| STG-015 | Accuracy and universal product matching | Planned | Research equivalent products, variants, model identifiers, warranties, and missing data |
| STG-016 | Website-search reliability | Proposed follow-up, number assigned by this register | Navigation, filters, layout changes, blocked access, and recovery; source SRC-003 |
| STG-017 | Supplier location discovery and verification | Partial conceptual discussion; methods unvalidated | Address types, branches, delivery eligibility, and refresh; source SRC-004 |

STG-016/017 are tracking IDs created here, not claims about the original conversation's stage numbering.

Stage 14 proposed trials at 10, 100, and 1,000 connected suppliers, plus a 10,000-supplier simulation, multilingual queries, outages, price changes, and complex requirements. None is recorded as executed. Proposed measures: time to first useful result, comparison completion time, relevant-product recall, supplier coverage, factual accuracy, request volume, and cost per search. Test design and acceptance thresholds remain open. This register records those plans without carrying them out.

## 10. Unresolved questions

Owners below are suggested roles, not assigned people. All questions are open at version 0.1.

| ID | Question / required outcome | Suggested owner | Priority and linked records |
|---|---|---|---|
| Q-001 | Can original Stages 1–13 and the original user corrections be recovered? Which recap-only requirements are accurate? | Research custodian + product owner | High; REQ-006–011, STG-001 |
| Q-002 | Are authorized API/direct connectors acceptable alternatives to literal website interaction, and under what conditions? | Product owner | High; REQ-001, PROP-001, SUP-001 |
| Q-003 | What does “universal” cover: products, services, countries, languages, buyer types, and initial market scope? | Product owner | High; scope not established in available user text |
| Q-004 | How is buyer location obtained, with what precision and retention, and how are local grouping and search expansion defined? | Product owner + research lead | High; REQ-002, PROP-007 |
| Q-005 | How are legal address, pickup branch, warehouse, delivery area, multiple locations, and unknown/conflicting addresses distinguished? | Location research lead | High; REQ-003, PROP-005/006 |
| Q-006 | What access permissions, participation model, authentication, request limits, and blocked-site behavior are required for each supplier? | Supplier operations + technical research | High; PROP-001/004/008 |
| Q-007 | Which result fields may be stored temporarily, for how long, and what separates permitted search evidence from a prohibited product catalog? | Product owner + data research lead | High; REQ-006/008 |
| Q-008 | How are identical products, variants, bundles, used items, incompatible regional models, and substitutes identified and explained? | Matching research lead | High; STG-015, PROP-010 |
| Q-009 | How are total price, delivery, taxes, currency, stock, warranty, and freshness verified; how are missing fields shown? | Comparison research lead | High; PROP-003/010 |
| Q-010 | What latency, recall, accuracy, supplier coverage, and cost thresholds are acceptable, and how will browser-based search alter Stage 14 assumptions? | Product owner + technical research | High; STG-014/016 |
| Q-011 | How are relevance, proximity, buyer value, commission, sponsorship, and commercial eligibility balanced and disclosed? | Product owner + business research | High; SRC-001 ranking proposal |
| Q-012 | What checkout handoff, purchase attribution, commission model, complaint process, refund visibility, and supplier accountability boundaries apply? | Product owner + supplier operations | High; REQ-007/009/010; recover history first |
| Q-013 | What evidence and review must be complete before research is considered ready for a later implementation decision? | Product owner | High; REQ-011 |
| Q-014 | Which original cited pages support each technical claim, and do they apply to the intended supplier websites? | Research custodian | High; SRC-007–010 |

## 11. Revision history

| ID / version | Date | Change | Reason / sources | Impact |
|---|---|---|---|---|
| REV-001 / 0.1 | 2026-11-08 | Created consolidated baseline; added requirements, proposals, supersession, decisions, evidence, questions, stage coverage, and update procedure | SRC-001–006; current documentation request | Established traceable working record; highlighted missing early stages and unverified citations |

Historical changes in section 6 are reconstructed transitions, not previously issued versions of this document. No earlier register version is claimed. Version numbering is editorial: increment the minor version for substantive research updates; use a patch suffix for wording or source corrections without a product decision; reserve a new major version for an explicitly approved baseline change. A version number does not itself mean approval.

## 12. Update procedure after every research stage

1. **Start from this baseline.** Identify the stage's question, scope, affected IDs, and prior open questions. Record a stable stage ID; do not create a disconnected replacement specification.
2. **Capture evidence.** Add sources with exact locators, dates, versions, limitations, and the claims they support. Separate source statements, research interpretation, examples, and measured results. Label unfinished work explicitly.
3. **Compare with current requirements.** Note support, contradiction, and scope changes against each affected REQ. Do not replace a user instruction because a proposed technique is easier. Ask for a product decision only where a genuine unresolved choice requires it.
4. **Record corrections and decisions.** Add DEC entries with the decision maker, actual decision date if known, source, rationale, alternatives, and affected IDs. Explicit new user instructions can be recorded immediately; assistant recommendations remain Proposed. Absence of objection is not adoption.
5. **Update the same registers.** Revise the product baseline, requirement status, findings, proposals, questions, and conceptual flow together. Mark replaced items Superseded, link their replacements, and preserve the original evidence. Close questions with evidence and a resolution; never delete them to imply completion.
6. **Check consistency.** Confirm that location routing, supplier website search, storage boundaries, checkout responsibilities, and research-only scope do not conflict across sections. Flag contradictions that cannot yet be resolved.
7. **Publish a revision.** Append REV with date, version, changed IDs, reasons, new sources, resolved/open issues, and decision status. Save the updated master and preserve the previous issued version as an archive. Keep this file as the current reference.
8. **Report the stage closeout.** State what was learned, what changed, what remains unverified, and the next research question. A stage can close with an unresolved result if the limitation is recorded; it cannot be described as technically validated without evidence.

This process is a manual documentation workflow. It is not an automatic sync, scheduled monitor, or software implementation. It applies when subsequent research is brought into this record.

### Reusable stage closeout form

```text
Stage ID / title:
Research date / researcher:
Question and scope:
Starting baseline version:
Sources added (SRC IDs, exact locators, dates, versions, limitations):
Findings (FIND IDs; reported / verified / measured / hypothetical):
Affected requirements and conflicts (REQ IDs):
User corrections or decisions (DEC IDs, decision maker, source):
New or changed proposals (PROP IDs):
Superseded records and replacements (SUP IDs):
Questions opened / resolved (Q IDs; resolution evidence):
Validation performed / not performed:
Register sections updated:
Revision ID / new version / remaining review needs:
Next research question:
```

## 13. Research readiness review

Before proposing implementation, the documentation should establish the product scope; resolve or explicitly accept key open risks; recover or confirm recap-only requirements; define website-access and supplier participation boundaries; specify location and product-matching evidence rules; agree storage and checkout boundaries; and define measurable performance, accuracy, coverage, and cost criteria. No item is marked complete merely because this register exists.

Current assessment: a documented initial baseline is available; full historical consolidation and implementation readiness are not established. The next useful documentation work is to recover early-stage material, confirm recap-only boundaries, and research website-search reliability and product equivalence under the clarified location-first model.
