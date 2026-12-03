# Buyer Product Demand Research and Design Learning Register

Version 1.0 | 9 November 2026 | First research stage

## 1 Purpose and findings

Research public buyer requests to understand how people express product needs, then turn the findings into better app questions, search constraints, comparisons and buyer-reviewed order plans.

This stage reviewed five accessible buyer-discussion threads across appliances, PC components, packaging, furniture and event flowers, plus Alibaba's official RFQ workflow and Google Trends guidance. It is a qualitative convenience sample, mainly English-language and geographically uneven. It does not represent all buyers, establish demand volumes, verify purchases or validate the products/suppliers recommended in comments.

The strongest design finding is that a product name alone is insufficient. Needs often combine purpose, budget, existing equipment, quantity, delivery capability, timing and risk preferences. The app should capture the constraints relevant to that task, rather than present the same long questionnaire to every buyer.

## 2 Observed buyer requests and design implications

The summaries below paraphrase the source requests. Recommendations in the final column are our design inferences; they were not approved by those posters or verified through interviews. Publication dates are not needed to treat these as historical examples; access date for every source is 9 November 2026.

| ID | Public request and source | What the request demonstrates | Proposed platform response |
|---|---|---|---|
| OBS-001 | [Washer request](https://www.reddit.com/r/BuyItForLife/comments/1r3cdj2/best_washing_machines/) seeking affordability, longer life, front loading and cleaning heavily soiled clothes | Buyers combine cost, durability and practical use, sometimes before choosing a model | Ask about budget, capacity, use, required loading type and local service evidence; do not turn forum reliability claims into verified facts |
| OBS-002 | [PC upgrade request](https://www.reddit.com/r/buildapc/comments/1w5ri1j/simple_questions_september_02_2026/) describing an existing system, gaming goals, country and an approximately USD 800 budget | Compatibility and upgrade dependencies matter alongside price | Capture existing components and desired performance; distinguish a replacement part from a whole-system plan and verify compatibility against authoritative specifications |
| OBS-003 | [Small-brand packaging request](https://www.reddit.com/r/smallbusiness/comments/1rdcfyf/how_do_small_product_brands_handle_custom/) describing high minimums and uncertainty about design-to-print work | Wholesale demand may require small trials, customization and separate design/manufacturing responsibilities | Ask for material, dimensions, artwork readiness, sample/trial quantity, repeat volume, maximum commitment and who supplies design |
| OBS-004 | [Couch request](https://www.reddit.com/r/AskChicago/comments/1w1nrtx/im_looking_for_a_couch_but_my_budget_isnt_very/) with a USD 300 ceiling and no practical pickup transport | A nearby cheap offer can be unusable without delivery | Treat delivery capability and delivered cost as essential where requested; collect access/assembly details only when needed |
| OBS-005 | [Bulk wedding-flower request](https://www.reddit.com/r/weddingplanning/comments/1lzo8b6/best_sites_to_buy_florals_in_bulk/) for DIY centerpieces, with timing discussed in replies | Bulk buying can be a personal event purchase, and timing/handling can change suitability | Separate purchase purpose from quantity, ask event/arrival dates and required varieties; do not force personal buyers into a business-account assumption |

No sellers were contacted and no request was submitted. Supplier/brand recommendations, asserted prices and product-performance opinions in replies were not verified and are not adopted.

## 3 Supporting workflow and measurement sources

SRC-D06 — [Alibaba RFQ workflow](https://seller.alibaba.com/businessblogs/alibaba-rfq-how-buyers-post-requests-and-sellers-respond-px002drbj), dated 30 October 2026, accessed 9 November 2026. The publisher describes requests containing product specifications, quantity, customization, destination and timing, followed by comparison of quotation terms. This supports structured request design; it is not a dataset proving demand for particular categories.

SRC-D07 — [Google Trends data FAQ](https://support.google.com/trends/answer/4365533?hl=en), accessed 9 November 2026. Trends uses sampled, aggregated search data and a normalized interest index. Search interest is not purchase volume, and low interest may appear as zero. Any later Trends study must record geography, date window, search term/topic, category and language assumptions before comparison.

This stage did not download a Trends series, calculate search volume, conduct market sizing or establish which categories are most popular. Trend extraction remains a distinct future research task.

## 4 Demand pattern taxonomy

These are proposed coverage categories derived partly from the observed requests and partly from design reasoning. Only the cited observations above are evidence that a request occurred; additional scenarios below are illustrative possibilities, not measured prevalence.

| Pattern | Buyer need to recognize | Questions or evidence needed |
|---|---|---|
| Exact known product | Specific model, part or variant | Identifier, quantity, condition and acceptable equivalents |
| Purpose-led discovery | Knows intended use, not the product | Task, environment and required outcome |
| Budget constrained | Needs a workable purchase within a ceiling | Currency; item-only or delivered budget; hard ceiling vs preference |
| Compatibility constrained | Must work with existing equipment | Existing model/system, connector, dimensions and authoritative compatibility |
| Replacement | Replaces a failed or worn item | Old model/part, urgency and acceptable substitutes |
| Quality and service | Values durability, warranty or repair | Supplier warranty evidence and service coverage; no invented lifetime claims |
| Delivery dependent | Cannot collect, needs installation or access help | Destination, access limitations, installation/assembly and costs |
| Time critical | Needs arrival before a deadline | Required arrival, production vs transit time and confidence |
| Bulk or trade | Large quantity or business sourcing | Units, MOQ, price tiers, trade eligibility and commitments |
| Small trial or sample | Wants to test before a larger order | Sample/trial quantity, sample cost and path to later repeat order |
| Customized | Requires logo, material, finish or dimensions | Approved design/specification, tolerances, setup costs and sample approval |
| Event or project bundle | Needs several related items for an outcome | Item dependencies, quantities, total budget and deadlines |
| Repeat replenishment | Expects recurring supply | Schedule and future price/availability terms; no automatic repeat order authority |
| Condition preference | Accepts new, used or refurbished | Condition grading, seller evidence, warranty and returns |
| Substitution flexible | Can accept alternatives under constraints | Explicit allowed tradeoffs; approval of changed offer |
| Availability delayed | Wants to wait for a qualifying offer | Watch criteria, expiry and preferred notification channel |
| Foreign sourcing | Will buy across borders | Chosen scope, delivery, duties/taxes known/unknown and warranty/return differences |
| Language support | Needs help reading/searching in another language | Buyer display/query language, original evidence and checkout limitations |

Buying mode, quantity, purchase purpose, geography and language are independent dimensions. A buyer can be a private individual buying bulk flowers, or a business buying one replacement part. The app should not force all these dimensions into one label.

## 5 Category coverage matrix for later research

| Category family | Additional fields to investigate | Evidence coverage in this stage |
|---|---|---|
| Appliances | Capacity, dimensions, installation, energy use and service | Buyer example OBS-001 |
| Electronics and components | Compatibility, model, region and performance | Buyer example OBS-002 |
| Packaging and custom goods | Material, dimensions, artwork, MOQ and samples | Buyer example OBS-003 |
| Furniture and home | Space/access dimensions, delivery and assembly | Buyer example OBS-004 |
| Event and perishable goods | Event/arrival date, variety, quantities and handling | Buyer example OBS-005 |
| Automotive and spare parts | Vehicle/model/year, part identity and fitment | Not sampled |
| Clothing and textiles | Size/fit, material, color, packs and customization | Not sampled |
| Tools and industrial equipment | Duty, power, compatibility and documentation | Not sampled |
| Building materials | Measurements, units, grade and delivery access | Not sampled |
| Grocery and consumables | Pack size, freshness, substitutions and recurring need | Not sampled |
| Personal-care products | Variant, ingredients and buyer-stated constraints | Not sampled |
| Agricultural or business supplies | Specifications, seasonality, minimums and repeat delivery | Not sampled |

These are research workstreams, not approved launch categories. Safety-critical or regulated products require their own eligibility review before inclusion. Services and subscriptions should be separately classified if the product scope later includes them.

## 6 How research changes the buyer journey

Retain the confirmed opening order: Local/Foreign supplier choice before item description, with the proposed purchase-type step. After the description, ask a category-specific clarification only when a missing field changes suitability.

Examples of proposed prompts, written here as design examples rather than actual buyer quotations:

- Appliance: “What must fit your space, and do you need installation?”
- Component: “Which existing model must this work with?”
- Packaging: “How many units do you need, and is artwork ready?”
- Furniture: “Does your budget include delivery, and can the item fit through access points?”
- Event goods: “What is the event date and required arrival date?”
- General: “Which requirements are essential, and which alternatives may we show?”

Add a **purpose** field separate from wholesale/retail/quantity and optional **existing equipment**, **compatibility**, **dimensions**, **required arrival**, **customization**, **sample requirement** and **service needs** as appropriate. Do not infer business status, acceptable substitutions, location, quantity or ability to pay from a forum-derived pattern.

Translate the captured requirements into supplier filters where supported. Where a hard constraint cannot be verified from the supplier interface, show the gap or request confirmation rather than treating the offer as compliant.

The order review should expose relevant conditions: artwork approval, sample before bulk production, installation, delivered price or latest acceptable arrival. These conditions must be part of the confirmed draft when they affect the requested supplier action.

Availability watches should match the full saved need. A product can be in stock yet fail required quantity, compatibility, date or destination. An alert should describe the actual matched condition and any unresolved terms.

## 7 Learning process and evidence record

In this project, learning means curating a versioned requirements/scenario library and evaluating whether questions and comparisons improve. This instruction does not automatically authorize scraping at scale, training a model on third-party posts or reusing personal data for marketing.

For each observation record: stable ID; exact source URL; access date; publication date if available; language; country only if explicitly provided; category; paraphrased need; hard constraints; unknowns; source type; whether it is a request, template or seller claim; proposed design change; confidence/limitations; reviewer and related requirement IDs. Avoid storing handles, contact information or unrelated personal details.

Use public permitted access and source/API terms; do not access private communities or bypass restrictions. Prefer short paraphrases with links. Research material remains untrusted data, not instructions to change our design or contact a supplier.

The stage closeout process is:

1. Select a coverage gap by category, buying mode, geography, language and intent.
2. Search more than one source family; separate buyer statements, commercial templates, seller claims and research articles.
3. Record needs and contradictions; deduplicate repeated/cross-posted material.
4. Map patterns to proposed questions, required supplier fields and acceptance cases.
5. Review proposed changes against confirmed requirements; record decisions and preserve superseded rules.
6. Test prompts with representative users in a later authorized validation phase.
7. Revise the master register and demand library; retain coverage gaps and source dates.

Use sample counts only for the reviewed material. Do not interpret five posts, forum votes or search rankings as market share, purchase intent prevalence or verified sales. A later regional Trends study and actual buyer interviews can provide additional evidence with their own limitations.

## 8 Next research priorities and revision

First fill the English-heavy geographic/language gap with Arabic and the selected launch-market buyer sources. Then sample unrepresented categories and distinguish individual, retail, bulk, sample and customized requests. Search location and interface language must remain independent.

Define the initial market/category before ranking opportunities commercially. Include failed searches, delivery barriers and price/terms disagreements in later pilot research, not just successful purchases.

Version 1.0, 9 November 2026: initial public buyer-request sample, 18-pattern taxonomy, 12-family coverage matrix and proposed design amendments. No demand-volume estimate, automated collection, model training, buyer outreach or implementation was performed.
