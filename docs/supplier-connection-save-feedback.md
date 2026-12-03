# Supplier connection save feedback

17 November 2026: Fixed silent disabled-button behavior in the connection wizard. Save remains actionable and explains missing commission consent, category/rate readiness or credentials. Saving displays progress for acceptance, configuration and encrypted credential storage, then opens Step 3 for a known-product live test. Requests and dashboard refreshes have a 20-second deadline. Failures remain visible and allow retry; token inputs are cleared after submission and never printed in messages. App-shell cache version updated.

Validation: 260 automated tests passed, including real submit-handler tests for missing consent, successful selected-website saving and rejected credential storage. This is not a confirmation that the user's private Shopify token has passed a live search. No private token was read or changed during this fix. Browser visual verification was unavailable.
