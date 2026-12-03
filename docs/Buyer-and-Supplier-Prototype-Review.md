# Buyer and Supplier Prototype Review
Version 3.3 | 9 November 2026 | STG-038 | Interactive concept, sample data only

## What changed
The earlier buyer-only entry is replaced by a shared introduction with “I'm buying” and “I'm a supplier”. Buyer and supplier journeys are designed together for joint advertising and a complete platform demonstration.

The preview retains Laptop, Extension and Mobile modes. Buyer browser mode shows a product page beside the assistant; supplier mode shows the responsive supplier workspace. This does not require suppliers to install a browser extension. No native desktop/mobile or extension package is implemented.

## Supplier screens
- Business profile: display name, supplier country, branch/local area, dispatch location and delivery coverage.
- Connection setup: commerce system selection and declared search, wholesale, quotation and stock-event capabilities.
- Simulated connection review: clearly distinguishes an example review from real permission, tests and activation.
- Status and offer preview: buyer-visible example, unverified stock/location, edit and sample pause/resume.
- Enquiry inbox: empty state or the buyer's exact reviewed sample requirement.
- Quotation editor: unit price, shipping, delivery estimate, validity/exclusions and supplier review before sample sharing.

## Optional enquiry and quotation review route
Buyer selects sample offer → private plan → reviews enquiry recipient/content/shared fields → confirms simulated enquiry → switches to supplier inbox → supplier edits and reviews quotation → shares sample reply → buyer reviews the quotation.

The enquiry snapshot preserves requirement, quantity, purchase mode, destination and selected supplier scope. Later buyer edits do not rewrite it. A new supplier quote requires fresh buyer review. Known quoted amount excludes unquoted taxes/duties; reviewed quote is not an order or payment.

## Scope and limitations
Everything is fictional and local to the preview. No store is connected; no location accessed; no live search, notifications, messages, carts, orders or payments. Country list is illustrative, not a global coverage list. Language selection shows a preview notice; translated screens are not implemented. The prototype demonstrates one latest sample enquiry/quote, not a production inbox.

Actual authority verification, connector installation, complete branch/address management, attachments, expiry enforcement, account/permissions, stock monitoring and full order/checkout flows remain future work. The visual design is not final branding.

## Checks
Script syntax and 13 lightweight state-transition checks passed: shared entry, supplier profile, connection route, simulated review, status/offer preview, empty inbox, buyer enquiry, supplier receipt, quote reply, buyer amount/review, mobile mode and return to shared home. These checks validate state logic in a lightweight harness, not browser layout or real integrations. Browser visual inspection was not completed in this stage.

Revision 2.0: buyer/supplier role parity, shared entry, onboarding concept and connected enquiry/quotation flow. Previous buyer preview retained in work archive. Research register updated separately.

## Main-flow correction, v2.2
The main journey is Local/Foreign supplier-country choice → purchase mode and item → authorized supplier API search → comparison and private planning → buyer review/confirmation → supported supplier handoff. Enquiry/quotation is a conditional branch when information, quantity terms or supplier acceptance require it. A product-page handoff does not confirm stock or final costs; those limits remain visible. Added simulated direct handoff review without an enquiry, retained quote-needed path and verified both branches with five lightweight checks. No real external actions.

## Confirmed core value flow, v2.3
Buyer expresses demand → Agentify understands, searches, compares and plans → seller provides the offer and fulfills the purchase. This user-confirmed flow is now the primary introduction: three explicit roles, Agentify in the middle, and benefits for both buyers and suppliers. Seller information feeds comparison; this is a responsibility/value relationship rather than a rigid chronology. Conditional enquiries and detailed screen steps remain secondary.

## Buyer and supplier design refinement, v3.0
The approved Buyer → Agentify → Seller core flow remains the introduction.

Buyer Studio now uses a focused requirement composer: scope/location versus destination; mode/quantity; product details; labeled example presets; a live brief in the desktop sidebar; and an explicit reviewed search brief before sample offers. The sidebar explains Agentify's understanding, API search, comparison and planning role without fabricated scores or savings.

Supplier Studio now has three short setup stages: Business → Locations → Connection. Business captures name, website and supplier country; Locations separates branch, dispatch and delivery coverage; Connection declares supported functions and shows a simulated review. A buyer-visible identity preview updates on field changes. Website syntax checks do not access or verify the business.

Laptop uses context in a side rail; the extension uses a focused panel; mobile stacks the same decisions and supplier setup stages. Actual responsive layout has not been browser-verified in this stage.

Direct supplier handoff and optional enquiry/quotation branches remain separate. Buyer approval and the connected sample response are preserved. No live location, stock, search, connection, message, order or payment occurs.

Script syntax and 13 lightweight checks passed for the approved core flow, buyer composer/live brief/review, offers, direct handoff, enquiry/quote, supplier identity/location/connection steps, simulated review and mobile-mode switch. These are state-logic checks, not live integration or rendered-browser tests.

Version 3.0: design refinement only; prototype records use fictional examples. No final brand/color approval or production implementation is implied.

## Language experience, v3.1
Expanded language selection and location-based suggestions for separate buyer/supplier roles. Manual override remains. Catalog: 641 language/locale entries and 258 countries/regions, not every language or complete translation coverage. English baseline plus seven draft label previews; explicit English fallback for missing content. Actual device location and runtime AI translation are not used. See Language Experience and Production Handoff v1.0 for provenance, checks and production gaps.

## Role welcome screens, v3.2
Buying and Supplying open separate introductions with one primary start/continue action. Buyer: describe, compare and decide; Supplier: introduce, connect and supply. Each explains Agentify's value and role boundaries using labeled examples. Workspace navigation/context panels stay hidden during welcome. Existing drafts and setup state are retained, and language/location changes do not skip welcome. Internal demo inbox/quote shortcuts still target their named screens. Syntax and 11 lightweight transition checks passed; browser layout not independently verified.

## Welcome navigation fix, v3.2.1
Reproduced an older saved welcome state undoing Continue. Added revision-guarded immutable state snapshots, valid resume targets, explicit button types and default click prevention. Nine lightweight regression checks passed. Installed-browser launch timed out, so actual browser layout/click verification remains uncompleted.

## Growth targets and participation preview, v3.3
Added buyer 1 million+ supplier and supplier 2 billion+ buyer global growth targets, explicitly not current participation. Role welcomes include SAMPLE — NOT LIVE counters and a manual simulated refresh between two illustrative snapshots. No automatic invented growth or actual platform count is claimed. See Growth Targets and Participation Counters v1.0 for future real-data definitions. Nine lightweight checks passed; browser layout not independently verified.
