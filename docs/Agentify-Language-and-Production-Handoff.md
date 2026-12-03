# Agentify Language Experience and Production Handoff
Version 1.0 | 9 November 2026 | STG-043

## Confirmed direction
Continue developing the interactive prototype for later production development. Include global language support and location-based language switching for both buyers and suppliers. Retain the earlier user requirement that a person can change language when the location's language is not understood.

Default policy: suggest language from the current role's location; a saved manual choice takes priority until the person restores automatic mode. Buyer and supplier preferences are separate. A foreign supplier country or edited delivery destination does not become the buyer's language source.

## What the prototype implements
- A searchable offline catalog of 641 language/locale entries, including script/regional variants.
- 258 country/region entries for location suggestions; these include territories and are not a count of independent countries or shipping coverage.
- Search by language name, localized name where runtime data supports it, or tag.
- A field to save other well-formed BCP 47 tags; structural validation does not certify registration, translation support or language existence.
- Automatic suggestions from buyer location country/region or supplier business country.
- Separate automatic/manual preferences saved per role within the preview.
- English baseline plus seven draft label previews: French, Arabic, Spanish, German, Portuguese, Simplified Chinese and Hindi. These are partial UI-label translations, not complete localized interfaces or reviewed commercial translations.
- Explicit English fallback for missing interface translations, including Traditional Chinese rather than silently substituting Simplified Chinese.
- Arabic preview direction switches to right-to-left; untranslated detailed content remains explicitly English.
- Country/region choices expanded in the Foreign and supplier business-country selectors.

The catalog is not every human language, and not a complete ISO/IANA registry. The user's all-language objective remains an open production requirement. The custom tag field preserves an extensible route; it does not supply missing translations.

## Location handling
The prototype uses example/editable locations, not actual device positioning or a Maps request. Changing the buyer country/region in language settings resets the example local search area to that country/region so a stale city is not presented as belonging there; the user can refine the area. Delivery stays separate.

Changing supplier business country updates the example supplier profile and resets its connection setup status. Actual branch/dispatch geography still needs verification. Language is a suggestion, not a statement that every resident speaks the inferred language. Multilingual regions must allow overrides.

Language changes never translate away identifiers, change quantities or prices, select another supplier country, or grant permission for supplier actions.

## Data and sources
Catalog snapshot generated on 9 November 2026 from the bundled runtime's Intl display-name data. Enumerated recognized two/three-letter names, canonicalized aliases, added selected script/region variants and deduplicated region aliases. Availability reflects that runtime's ICU/CLDR coverage; it is not proof of language completeness. Script differences in likely country-language inference are preserved.

Official references consulted:
- [Unicode locale identifiers and likely subtags](https://www.unicode.org/reports/tr35/): language/script/region identifiers and likely-language inference.
- [Unicode language identifier guidance](https://cldr.unicode.org/index/cldr-spec/picking-the-right-language-code): base identifiers and appropriate qualifiers.
- [Intl.DisplayNames](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DisplayNames/DisplayNames): display-name behavior and fallback.
Checked 9 November 2026. The runtime snapshot was used as available data; no full registry or fresh CLDR dataset was downloaded. These sources do not assert our translation quality or all-language capability.

## Production architecture proposal
The present DOM label replacement is a prototype technique. Replace it with stable translation keys and component-level message catalogs during the production build.

Separate:
1. Language inventory/registration and script/variant identity.
2. Interface translation coverage and review status per surface.
3. Locale formatting for money, numbers, dates and units.
4. Supplier text/quote translation, preserving original evidence and commercial conditions.
5. Location-based suggestions, user preferences and fallback logic.

A coverage record must say selectable, interface-partial, interface-reviewed, supplier-content-supported or unavailable—not a single misleading supported flag. Never show sensitive approvals in an unfamiliar fallback without a clear choice. Define fallback order and required translated content for a safe action; untranslated critical terms must remain visible and reviewable.

No runtime AI translation, paid service, new account or supplier content transmission has been added. Translation-provider selection, credentials and production policy are separate later work. Native applications, extension packaging, authentication, synchronization and actual supplier APIs remain unimplemented.

## Production acceptance and remaining scope
Before release, verify the target inventory against a maintained authoritative registry, document license/provenance, obtain translation coverage and review, test script/font coverage, keyboard/screen-reader behavior, RTL/mixed scripts, locale formatting, pluralization and critical approval wording. Test both roles and all three surfaces, missing-language fallbacks, stale location, denial of location access and preference synchronization.

The all-language objective requires a scoped, measurable coverage definition and sustainable translation/support process. Catalog inclusion is not fulfillment of that objective. No launch-ready or universal translation claim is made.

## Verification and revision
Syntax and 16 lightweight checks passed: catalog counts, buyer location suggestion, label replacement/reversion, Foreign choice independence, manual override, visible fallback, persistence through location change, supplier Arabic suggestion/RTL, role separation, restoring auto mode and existing brief/handoff/quotation flows. This is state-logic verification, not rendered-browser testing or live location/API testing. Later script-sensitive country inference was added and inspected for Taiwan, Serbia and Saudi Arabia.

Version 1.0: documented global language target, actual prototype coverage, honest fallback and production handoff requirements. Feasibility PDF remains v1.9 and predates expanded client/language scope.
