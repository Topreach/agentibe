# Agentify: Multicategory Retrieval, Media and Comparison

Version 1.0 · 9 November 2026 · STG-047

## 1. The experience we are building

**Buyer expresses demand → Agentify understands, searches, compares and plans → seller provides the offer and fulfills the purchase.**

Agentify interprets the request, chooses the right category workflow, searches eligible authorized sources and presents a decision workspace. The AI does not create inventory. The supplier/agent/dealer remains the source of the offer. Buyer confirmation remains necessary before outgoing actions.

The same platform can support a keyboard, a used car, an apartment or land, but those assets need different requirements, evidence, costs and next actions. The category must change the experience, not merely its icon.

## 2. Retrieval pipeline

1. Accept buyer text and optional explicitly supplied reference images. Preserve original words, language, selected supplier scope/country and destination.
2. Produce a structured draft: category, buy/rent/lease intent, quantity, budget/currency/period, stated attributes and material questions. Do not assume unspecified requirements. Show tentative visual observations separately.
3. Buyer reviews the brief. Resolve unclear transaction type and material constraints without making the buyer complete every possible field.
4. Choose eligible connections by actual supplier business location, category, permissions and supported operations. Foreign uses the buyer-selected supplier country. Asset location is a separate filter for property, land and vehicles.
5. Translate through category/supplier drivers, apply supported filters and retrieve source records with bounded pagination, deadlines and partial coverage. No silent worldwide search, scraping fallback or invented offer.
6. Normalize facts and media while preserving units, variants, transaction/price basis, source, context and freshness.
7. Filter hard constraints before ranking. Keep exact matches, alternatives and insufficient-evidence offers distinct. Never hide missing fees or conditions behind an AI score.
8. Present category-specific cards, evidence drawers and comparison views. Help create a private plan. Use a supported handoff, enquiry, quotation, inspection or viewing route as appropriate.

Search, AI extraction and media interpretation are separate services. Supplier access remains independently authorized; the new OpenAI key does not provide listing access.

## 3. Category requirements and presentation

| Category | What Agentify clarifies | Comparison and evidence | Appropriate next step |
|---|---|---|---|
| Physical products | Exact model/specification, condition, quantity/unit, pack/MOQ, budget and destination | Variant, pack basis, eligible price tiers, stock semantics, delivery, known taxes/fees and warranty | Reviewed supplier handoff; quote only when needed |
| Vehicles | Buy/lease, make/model, year, trim, mileage/unit, fuel, condition, budget and location | VIN or listing identity where available; mileage, history/inspection evidence, fees, location and seller identity | Save shortlist, request inspection/history, plan viewing or reviewed enquiry |
| Property | Buy/rent, property type, asset area, rooms, floor area, furnishing, budget period and timing | Sale versus rental price; monthly versus annual basis; service/deposit charges; tenure/availability claims; agent/location evidence | Viewing plan, documented enquiry or offer review; not a shopping cart by default |
| Land | Asset location, area/unit, intended use, tenure preference, budget and access needs | Parcel/survey identifiers, area, total/per-area pricing, stated use, access/utilities, ownership/title evidence and independent verification gaps | Document request, site visit and professional verification before commitment |

Dealer/agent business country, asset country, dispatch and buyer destination can differ. A German agent marketing land in Ghana does not make the parcel German. The buyer's foreign supplier-country choice remains explicit; ask separately where the asset should be.

## 4. Images, video and documents

Two media streams must stay separate:

- **Buyer reference media:** helps express a need. AI may suggest category, visible style or attributes for confirmation. It must not assert an exact model, legal boundary, ownership or condition merely from appearance.
- **Supplier listing media:** display only with appropriate rights and provenance. Preserve listing association, captions, source/update date and whether original, edited, staged or AI-generated where known. Do not replace missing real photos with generated pictures that appear authentic.

Proposed gallery: hero image, room/angle/category labels, original-image access, floor plans/surveys as separate document types, video thumbnail with duration and an explicit play action. Show unknown media rather than fabricated assets. Accessible captions/alt text and low-bandwidth controls are part of the design.

For later video analysis: authorized ingestion → file/type/size checks → bounded frame selection with timestamps → separate audio transcription where permitted → tentative observations linked to frames → buyer confirmation. Do not treat sampled frames as a complete inspection. The selected initial model documents image input and no native video support, so raw video must not be advertised as implemented analysis. [S1, S3]

Land boundaries need authoritative geospatial/survey evidence, not a line drawn by the model over an image. Photos/video do not prove title, occupancy rights, roadworthiness or structural condition. These are product evidence boundaries, not jurisdiction-specific legal advice.

## 5. Comparison that helps a buyer decide

Proposed workspace:

- **Requirement rail:** editable must-haves, preferences and unresolved questions.
- **Category-specific offer canvas:** relevant facts immediately visible, with image/video/document access where authorized.
- **Difference view:** compare a small chosen shortlist, highlighting decision-relevant differences and missing evidence.
- **Evidence drawer:** field-level source, statement versus verification, retrieval date and possible conflicts.
- **Private plan:** selected supplier/asset, confirmed and unknown costs, due-diligence/viewing tasks and exact next action.

Useful proposed innovations are an evidence-linked explanation, visible missing-information checklist, total-cost completeness indicator based on known components, and category-aware action planner. Do not invent an opaque universal quality/trust percentage or claim those ideas have no competitors.

Comparison rules: do not mix currencies without a sourced conversion; monthly rent is not annual rent; asking price is not valuation; a car with different history is not identical; land price per square metre is not total plot price. Normalize units only when unit definitions and inputs are known. Area-derived calculations must preserve source values and rounding. Separate cost arithmetic from recommendations.

Ranking first respects buyer hard constraints and geographic eligibility; then uses transparent category criteria and chosen preferences. Explain tradeoffs from retrieved evidence. Unknown cost is not zero, missing history is not a clean history, and seller claims are not independent verification. Referral income must not secretly alter ranking.

## 6. Listing and evidence contract

Common envelope: source connection and supplier IDs; category/transaction; stable listing/asset identifiers where available; source URL; retrieved/update time; listing status; supplier business location; asset/dispatch location; price amount/currency/basis/context; category attributes; media with rights and origin; allowed actions.

Each important attribute should ultimately carry value, unit, source reference, observation time, statement/verification status and any conflict. “Verified” requires a specific verification method; it is not a label supplied by an AI explanation. Preserve separate listing and asset identities; do not merge distinct properties/vehicles based on similar titles or photos.

RESO documents a property data-transport standard and data dictionary; it does not grant permission to every broker/MLS feed. NHTSA vPIC documents vehicle/VIN specification decoding, not a universal vehicle marketplace or vehicle-history guarantee. [S4, S5]

## 7. Working implementation delivered

The source project under `agentify-retrieval/` contains:

- A live OpenAI requirement-extraction function using structured output, source-quote checks, nulls for unknowns and tentative image-observation handling.
- Four category profiles and a normalized listing/presentation model with category-specific rows and missing fields.
- A supplier driver interface, authorization/category/geographic routing, deadlines and partial failures.
- Transparent currency/price-basis comparison buckets and rights-gated media metadata.
- CLI entry points for live brief extraction, fictional demonstrations and honest no-source coverage.
- Ten passing offline tests.

One real text extraction was verified with the approved API key. A later budget-period field and three-question instruction refinement were not re-tested with another paid request. Image handling is implemented at the request/validation layer but not live-tested; video preprocessing/playback remains a design proposal.

No real supplier, property feed, vehicle inventory, land registry, media upload service or public-facing application backend has been connected. Existing inline screens remain a simulation. No claim is made that production retrieval or media presentation is complete.

## 8. Next implementation slice

Choose an authorized source connection with actual documentation and credentials/permission, implement its mapping and filters, then connect a separately authenticated application backend to the reviewed brief/results experience. Preserve the global architecture; sample regions are tests, not launch restrictions.

Prioritize a complete read-only slice: reviewed requirement → authorized source → normalized offer → media-rights checks → category comparison → private plan. Add viewing/enquiry/cart writes only through separate capability acceptance and approval controls. A missing connection must remain unavailable rather than quietly falling back to fictional results.

Production work still includes full schemas and validation, account/tenant isolation, exact-location privacy, endpoint/media validation, cost/request budgets, cache/retention policies, localization beyond draft labels, real supplier acceptance and deployment. Re-estimate all costs and schedules; the historical feasibility figures do not price this expanded multi-category/media/client scope.

## Sources and revision

Official pages checked 9 November 2026:
- S1 [OpenAI images and vision](https://developers.openai.com/api/docs/guides/images-vision): image-input mechanism and limitations.
- S2 [Structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses): structured response contract; schema conformance does not prove factual accuracy.
- S3 [GPT-5 mini](https://developers.openai.com/api/docs/models/gpt-5-mini): initial configurable model capability reference, not a claim it is the latest or optimal model.
- S4 [RESO Web API](https://www.reso.org/reso-web-api/) and [transport specifications](https://transport.reso.org/): property data interoperability, separate from access rights.
- S5 [NHTSA vPIC API](https://vpic.nhtsa.dot.gov/api/): vehicle specification/VIN data scope.

Revision 1.0: category-specific architecture, media/evidence presentation design and implemented first foundation. The approved Buyer–Agentify–Seller positioning and buyer action controls remain unchanged.
