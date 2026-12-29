# Buyer results reading area

Implemented locally on 29 December 2026; not deployed.

Completed supplier searches now open a results-focused view. The real request form moves into an accessible native “Edit request” disclosure, retaining the conversation, reviewed values and consent controls. Offer cards use the full available content width in a single readable column. Keyboard focus moves to the results heading when the response arrives. Discussing an offer reopens the request area and focuses its composer. Starting a new request restores the original writing layout.

The expanded conversation has no fixed message-height ceiling in results mode. Supplier results use normal page scrolling, with larger offer headings and body text. Desktop navigation and mobile layouts remain available.

Validation: 15 browser acceptance checks passed at 1440px, 390px and 320px, including accessibility scans, full-width offer geometry, retained requirements after reopening the editor, and no search on editing alone. Six focused presentation/preview checks passed. Both native web asset bundles rebuilt successfully; signed mobile packages were not produced. Homepage previews were recaptured from the actual buyer application, and the 156-file connector inventory passes.

Evidence: `work/buyer-results-layout-verified.log`, `work/buyer-results-focused.log`, `work/buyer-results-mobile-build.log`, and `work/matching-buyer-{desktop,phone,small-phone}.png`.

## All-offer comparison overview

The results now begin with a comparison matrix containing every returned offer, without pagination or a twelve-offer truncation. Each compatible comparison group has its own table. Columns show supplier/offer, listed price with currency and basis, confirmed total or an explicit unknown, supplier location, requirement counts and every individual requested criterion. Claim matches, conflicts, confirmation needs and non-comparability remain distinct. Offer names link to their full evidence and actions below; selecting a link moves keyboard focus to that offer.

The supplier column remains visible when scrolling across criteria. The table is a keyboard-focusable horizontal scroll region and does not cause page-wide horizontal overflow. Small screens require scrolling to read all options and columns; no claim is made that every option and criterion fits simultaneously on every screen. Twelve supplier connections can return more or fewer than twelve offers.

A dedicated browser scenario returns twelve synthetic options, checks that all twelve rows are present together, tests detail navigation, and runs accessibility checks at desktop, 390px and 320px. See `work/buyer-comparison-overview-tests.log` and `work/buyer-twelve-options-{desktop,phone,small-phone}.png`.

## Expanded comparison and property galleries

Buyers can choose “Expand comparison” to move the existing comparison into a large native dialog. It preserves every row and event handler. Closing or pressing Escape restores the inline comparison and keyboard focus. Selecting an offer from the dialog closes it and focuses the corresponding detailed card. It does not open automatically or discard the buyer's request.

Offers with authorised image media expose “View photos” in the matrix and clickable thumbnails on detailed cards. A separate gallery shows the large supplier photo, caption, position, previous/next controls and thumbnail selection. Arrow keys browse images; Escape or Close returns to the originating comparison or thumbnail. Galleries can open over the comparison dialog and return to it. Broken photos display a status message and leave other photos accessible. Route changes close obsolete dialogs.

The gallery uses the existing authorised `/api/offer-image` endpoint and original media indices. It does not fetch arbitrary external images directly or manufacture missing property photographs. Existing supplier floor-plan, survey and document links remain available. The interface supports image collections for other categories as well; actual coverage depends on the connected supplier providing media.

Final browser run: 12 checks passed across desktop, 390px and 320px, including nested dialogs, focus return, all twelve options, accessibility, gallery navigation, missing-photo recovery and floor-plan links. Evidence: `work/buyer-comparison-gallery-tests.log` and `work/property-gallery-{desktop,phone,small-phone}.png`. Buyer and Seller native web bundles rebuilt; these are not signed mobile releases. Changes remain local and undeployed.
