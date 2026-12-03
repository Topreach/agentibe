# Agentibe — Buyer service requests and company matching

Updated: 11 November 2026

Confirmed requirement: a buyer can request application, website, chatbot or other development work, describe a budget and optionally specify technologies. Companies match by the delivered service; a technology is a capability constraint, not the service category.

Implemented buyer fields: optional maximum budget, currency, comparable billing basis (whole project/hour/month/year), optional comma-separated technologies, and preferred versus required technology intent. The buyer description and explicit service group remain available. Common English development descriptions suggest a service group where none was selected; these suggestions are labeled for buyer review. This is bounded rule-based interpretation, not a claim of general AI intent extraction or multilingual understanding.

Only configured, authorized suppliers in the requested location and matching service groups are searched. The brief is forwarded through the standard supplier driver and generated seller connector. Evidence-backed technology claims can be shown as supplier-claimed matches. Missing evidence is marked for confirmation; companies are not falsely presented as meeting required technologies. Technology omission does not exclude a service provider. Comparable stated prices can be within/above the budget; quote-only, missing-price, currency-different or billing-basis-different offers are labeled accordingly. No currency conversion, hourly-to-project conversion or scope-equivalence assumption is made.

Buyer results now render returned supplier service offers and their source links, with budget/technology qualification labels. Price ordering remains the existing nominal-price comparison, not a claim that the cheapest company is best or that scope, delivery, availability and quality have been verified. No enquiry, message, purchase or commission charge is triggered by searching. Buyer confirmation and supplier quotation remain necessary for the next commercial step.

The running development search endpoint still has no active supplier registry connected and honestly returns no_connected_sources. No company inventory or quotes were fabricated. Company matching logic and presentation were verified using isolated test fixtures. Connecting the approved registry and trusted service-capability/order sources remains production integration work.

Validation: 142 automated checks pass, including description-to-service suggestions, optional technologies, budget/currency/basis validation, unknown capability evidence, authorized matching and no-source behavior. An Edge browser check verified a 390px phone form, submitted budget/technologies, source-backed result presentation, omitted technology handling, saved brief recovery and no page errors/overflow. Chrome could not start in this environment; Edge completed the browser verification. No paid AI call or external supplier request was made.
