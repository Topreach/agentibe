# Agentify — Guest Access, Buyer Accounts and Reviews

Version 1.0 · 9 November 2026

## Buyer experience

Buyers may search, describe demand, compare offers and prepare a private order plan without registration. Offer an optional, dismissible sign-in invitation at a useful moment; declining preserves the current search. Sign-in never approves an enquiry, purchase or supplier message.

Suggested copy: **Sign in to save your searches, keep your transaction records and get support with your orders.**

Actions: **Continue with Google** · **Continue as guest**

Account creation follows the buyer's successful Google sign-in and consent. First-time users receive an Agentify account; returning users resume their account. No silent registration, forced sign-in to search or repeated blocking prompts. Personalization uses saved preferences/history with understandable controls; do not imply sign-in guarantees better product matches.

## Buyer account sections

Saved searches and preferences; saved order plans; transactions with supplier, item, amount/currency, payment and fulfillment status; receipts/source references where available; reviews; order-linked support cases; language and delivery settings. Show only transactions actually recorded through permitted integrations, not every purchase the buyer makes elsewhere.

## Guest transaction recovery

Guest search access is independent of supplier checkout requirements. For a guest order, retain an opaque order reference and provide a secure recovery/claim route. Linking it to a newly signed-in account requires verified ownership, such as a single-use order token and proof from the purchase flow. Never attach orders solely because a typed email or Google profile name matches. Google sign-in identifies a person; it does not prove ownership of a supplier order.

## Completion and review journey

1. Record the attributed transaction with verified order/payment evidence.
2. Confirm category-appropriate completion: goods delivered/collected, vehicle handover, or property/land transaction milestone. Payment alone is insufficient. Agree source evidence rules per category before launch.
3. Automatically offer an optional review invitation after recorded completion. If signed out, invite the buyer to continue with Google to access the verified order and submit the review. Do not automatically post a rating or review.
4. Link one review to the authenticated buyer and recorded purchase; allow honest feedback and apply documented moderation independent of rating. Product and supplier/service ratings should be presented separately when implemented.
5. Support remains available for failed delivery, cancellation or disputes before completion. These buyers must not be required to submit a completed-purchase review to raise a complaint. Later refunds do not erase valid historical feedback; show relevant status where appropriate.

Notification delivery, reminder limits, opt-out and channel consent must be implemented before sending invitations. No outbound invitation is sent by the current foundation.

## Support

Provide Help on guest and signed-in screens. General help needs no login. Order-specific support requires ownership verification; signed-in buyers can open a case from the transaction and track responses. Guest buyers use their secure order reference/recovery route. Support escalation into supplier oversight must preserve evidence and avoid exposing another buyer's details.

## Implementation status

The internal purchase-review service now requires recorded fulfillment confirmation in addition to authenticated purchase ownership; all 43 automated tests pass. Current fulfillment confirmation is an internal trusted-integration record, not independently verified completion. Google sign-in, buyer account storage/screens, guest-order claiming, support intake and automatic review invitations are specified here and remain to be implemented. Production needs verified Google ID tokens, secure application sessions, account linking rules and independently verified supplier events. Do not accept an arbitrary client-supplied identity as authentication.

## Evidence

Google Identity Services supports sign-in with user consent and returning profile credentials: https://developers.google.com/identity/gsi/web/guides/overview
Google sign-in integration separates authentication from permission to access Google APIs: https://developers.google.com/identity/gsi/web/guides/integrate
Reviewed 9 November 2026. Sign-in grants no implied Gmail or other Google service access.

## Supplier-specific reviews before payment — 9 November 2026

Each supplier has a separate review history. Show that supplier's published rating, review count and review link on its offer in search/comparison, on its profile and again in the final purchase summary before payment or an external supplier checkout handoff. Reviews remain readable by guest buyers. Never combine different suppliers' ratings or present a product rating as the supplier's service rating. A supplier with no published reviews displays “No reviews yet,” not a zero rating or invented score.

The review detail shows purchase-linked feedback, date and verified-purchase status, with rating distribution and newest/lowest/highest sorting planned for the interface. Supplier responses should be labeled separately when implemented. Show the rated supplier's identity next to the payment destination; changing supplier updates the displayed reviews. For multi-supplier orders, show reviews separately for every participating supplier.

The internal publicSupplierReviews method now returns only published reviews for the selected supplier, a count and an average (null when none), omitting buyer identity, order references, case evidence and internal moderation reasons. Free-text reviews still require moderation/redaction before publication. A supplier-specific isolation/publication test brings the suite to 44 passing tests. Public review screens, pagination/sorting and prepayment wiring remain to be implemented.
