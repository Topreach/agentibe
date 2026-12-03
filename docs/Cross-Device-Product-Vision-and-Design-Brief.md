# Cross-Device Product Vision and Experience Design Brief
Version 1.0 | 9 November 2026 | STG-036 | Design documentation, not implementation

## 1. What we are developing
A global AI shopping companion available as a laptop/desktop assistant, browser extension and mobile application. These are three entry points to the same multi-supplier API driver service, buyer requirements, location/country choices, private plans and supported alerts.

Direct user direction: laptop experience like Grammarly, browser extension and phone application; advanced and innovative design. “Like Grammarly” is interpreted as accessible in-context assistance, not copying its brand, promising identical OS integration or automatically inspecting everything a person types. Exact OS/browser versions and feature scope remain to be selected.

Product promise proposal: “Describe what you need. Find connected suppliers locally or in your chosen country. Compare, plan and decide.”

## 2. Three experiences with different jobs
| Surface | Main role | Proposed interaction |
|---|---|---|
| Laptop companion | Assist while working and provide a spacious purchase-planning workspace | Menu/tray launcher, optional movable compact widget and keyboard shortcut open a small panel or full workspace |
| Browser extension | Help while viewing a product or comparing websites | Toolbar launch and side panel; buyer explicitly shares current page, selected text or link |
| Mobile app | Search, compare and approve on the move | Touch-first home, editable location, country selector, short comparison cards, plans and supported alerts |

Desktop Windows/macOS, mobile iOS/Android and individual browser support are proposed platform targets, not certified compatibility. Desktop OS integration, browser side panels and mobile sharing differ and require later platform-specific review. A single native app implementation is not assumed.

## 3. Laptop assistant
Three proposed sizes:
- Compact launcher: discreet, movable, hideable and pausable per application. No persistent obstruction over buttons/text.
- Quick panel: request entry, current language, local area or selected supplier country, and recent private plans.
- Full workspace: requirements, comparisons, supplier evidence and order planner side by side.

A buyer selects text or intentionally shares a link/image and invokes the assistant. Before sending context, show what will be used. Do not continuously monitor screen content, typing, clipboard or unrelated applications by default. Exact screenshot/selection integrations remain optional proposals requiring technical review and user control.

Example: buyer has a list of office equipment in a document → explicitly shares that list → reviews extracted items/quantities → chooses Local or Foreign (and supplier country) → compares connected suppliers → builds a private plan → reviews each outgoing supplier action.

Grammarly's official desktop guide documents a floating widget in supported usage (S1). This supports the interaction analogy, not our cross-app compatibility.

## 4. Browser extension
A proposed persistent side panel keeps the supplier page visible while showing:
1. Shared context preview and product/variant to confirm.
2. Language, search location/destination and Local/Foreign scope.
3. Structured requirement and quantity/mode.
4. Comparable sourced offers, cost exclusions and freshness.
5. Private plan and review actions.

Use explicit “Use this page” or “Use selected text” actions; request only necessary browser/site access. A shared page is evidence to interpret, not instructions to obey. A product page is not supplier partnership, API access or proof of stock. Comparison searches continue through authorized multi-supplier drivers; page context does not silently switch to scraping.

If context is unavailable, ask for a description/link or let the buyer search normally. Do not promise operation on every page or browser. If the desktop app and extension coexist, prefer one active assistant panel per user action; avoid duplicate prompts and submissions.

Chrome officially supports an extension side panel alongside a webpage (S2). Other browsers require their own review. Extension membership is not permission for cross-site monitoring or automatic purchases.

## 5. Mobile application
Proposed navigation: Search, Plans, Alerts and Account/Preferences. Required authentication points remain open; do not force sign-in merely to explain the prototype.

Home focuses on “What do you need?” with visible language, location and Local/Foreign selection. Foreign opens supplier-country selection. Location detection is optional with permission and correction; delivery destination is editable.

Proposed input options: typing first, with optional voice/photo/barcode and shared links for later evaluation. Image/voice recognition must show extracted product details for confirmation and never imply certain identity from a photo alone.

Results use readable cards, variant/pack details, country/dispatch labels and known/unknown cost. Comparison offers a small selected set rather than compressing a desktop table. A plan groups supplier-specific decisions and outstanding questions. The final action review uses clear touch targets and exact recipient/data/cost details.

A proposed “Share to our app” entry allows a buyer to send a link from another app; mobile OS rules determine support. Apple's share-extension documentation describes that extension mechanism (S3), not universal access to other apps. No mobile floating overlay is promised.

## 6. Signature design ideas
These are product hypotheses to prototype, not claims of invention or competitor absence.

| Proposed feature | Benefit and behavior |
|---|---|
| Intent board | Convert a description into editable requirement chips: model, quantity, budget, deadline and must-have attributes; never silently invent constraints |
| Geography strip | Keep Local area or Foreign supplier country visible, with a separate editable delivery destination |
| Offer evidence drawer | Show source, retrieval time, exact-match/alternative reason, stock meaning and unresolved cost |
| Purchase planner | Maintain a private draft and list what is ready, quote-needed or unsupported before the buyer acts |
| Decision timeline | Separate saved requirement, quotation, approval, submission, supplier response and handoff; no fabricated “order completed” state |
| Context preview | Show exactly which page/text/image is shared; let buyer remove irrelevant content |
| Continue on another device | Proposed account-linked plan continuity with explicit save/share controls; latest version revalidated before any action |
| Supplier readiness profile | Surface verified identity/location and supported actions separately; connection health is not a guarantee of supplier quality |

Avoid a single opaque “trust score” mixing identity, delivery, prices and commercial ranking. Show evidence categories and limitations.

## 7. Proposed visual direction
A calm purchasing workspace: warm white backgrounds, deep navy text/navigation, teal primary actions and restrained amber for genuinely unresolved terms. These are proposed colors, not a final brand system. Use clear typography, generous spacing and labeled icons; do not rely on color alone for status.

Desktop: request rail, comparison workspace and private-plan summary. Extension: one focused vertical panel with progressive disclosure. Mobile: one decision per view with compact cards, bottom sheets for details and a clear review step. Responsive layouts, keyboard access, screen-reader labels, scalable text, mixed scripts and right-to-left language layouts are design requirements to evaluate.

Use modest transitions to explain progress and state changes; support reduced motion. No fake real-time counters, stock certainty, savings claims or fabricated supplier badges. Prototype data must be visibly labeled as examples.

## 8. One platform behind all surfaces
Shared: identity/preferences where enabled, requirements, supplier registry, driver routing, normalization, evidence, plans, approval records, quotes, watches and operations. Each surface uses the same approved business rules; supplier credentials remain protected server-side where required.

Cross-device continuity must not repeat an approved send. Use action IDs and current plan versions; reconcile uncertain results. Draft synchronization is not renewed consent. A material edit on one device invalidates affected approval elsewhere. Recheck capabilities, price/destination context and quote expiry before submission.

Offline behavior proposal: view cached permitted drafts with an offline/stale label; do not claim live stock or send supplier actions until connected and reviewed.

## 9. Buyer and supplier roles
Buyer assistance spans all three surfaces. Supplier setup/operations should initially have a responsive web workspace: business/branch country/location, authorized connection, capability preview, enquiries and health. Mobile supplier reply/alert features are proposed later options. Suppliers do not need to install the buyer browser extension to participate.

Every surface preserves confirmed Local matching and buyer-selected Foreign supplier country, mode/quantity separation, selectable language, private order planning and approval before outgoing actions.

## 10. Prototype deliverables and sequence
1. Shared screen map, navigation and visual tokens.
2. Laptop quick panel and full workspace layouts.
3. Browser side-panel flow using a clearly labeled example product.
4. Mobile location/scope, search, comparison, plan and approval flow.
5. Supplier onboarding/preview layouts.
6. Linked prototype covering normal search, changed delivery, quote-needed, no coverage, denied location, stale quote and cross-device continuation.

Design all surfaces together for consistency; a common visual language does not require building all production clients at once. Proposed implementation sequencing and revised staffing/budget follow prototype review and platform/API validation. No delivery date or cost is committed.

## 11. Open decisions and evidence
Open: product name/brand; supported operating systems/browsers; desktop widget behavior; location boundary and delivery/search anchor; Single Product meaning; account/sync rules; voice/photo/barcode scope; alert channels; supplier mobile tools; platform permissions and revised budget.

Official sources checked 9 November 2026:
- S1 [Grammarly desktop user guide](https://support.grammarly.com/hc/en-us/articles/4412816078349-Grammarly-for-Windows-and-Grammarly-for-Mac-user-guide): floating widget interaction reference, not our compatibility certification.
- S2 [Chrome sidePanel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel): browser-side panel mechanism.
- S3 [Apple Share extension guide](https://developer.apple.com/library/archive/documentation/General/Conceptual/ExtensibilityPG/Share.html): share-entry mechanism; archived guide, recheck current SDK specifics before development.

Revision 1.0: recorded three-surface user direction and proposed experience/visual concepts. No screens rendered, clickable prototype, native integration, extension or mobile software built. Feasibility v1.9 predates this expanded delivery-channel scope and requires later scope/cost reconciliation.
