# Shopify setup blocker: saved region placeholder

17 November 2026. Read-only inspection found Shopify commission accepted but no saved API setup, credential, health test or operator review. Replaying setup validation with the saved non-secret profile reproduced: Selected state/province/region does not belong to the supplier country. The saved region had an empty code and the selector placeholder Choose state / province / region as its name.

Fixed placeholder capture in the company form and omitted unselected region names in the connection wizard. The backend now treats only that exact legacy placeholder with no code as an absent optional region; actual invalid codes and arbitrary names still fail validation. The existing saved profile now passes setup validation without editing account data or accessing any private token.

263 automated tests passed. This repairs saving; live search and operator approval still follow. No live supplier or payment activation was performed.
