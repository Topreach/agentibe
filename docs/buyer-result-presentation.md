# Buyer search result list and offer details

Search results show compact rows with an approved thumbnail (when available),
option number, offer title, supplier/location, listed price/basis and final-cost
status. Option numbers identify rows; they do not claim a best-buy ranking.

**View details** or the offer title opens the selected offer in a native modal.
It contains the existing gallery, video controls, full description, costs,
specifications, supplier evidence, reviews and available actions. Cost/evidence
details start expanded in the popup. Missing fields remain explicitly unconfirmed.
The popup scrolls independently and has a sticky Close details control. Escape
closes it and focus returns to the originating row. Choosing another offer does
not replace the list. Starting a supplier discussion closes the popup so the
buyer can reach the actual chat editor. Closing details stops loaded videos and
removes embedded players.

All returned rows remain on the page without pagination. A side-by-side table
follows the list and can be expanded. Selecting its offer link opens the same
detail popup. Photo buttons continue to open the gallery directly. Mobile layouts
keep row content within the viewport, and detailed evidence stays in the popup.

Repeat local acceptance:

```powershell
npm --prefix mobile run test:sandbox:ecommerce
```

The tests use the connected fictional shop, desktop/phone layouts, both offers,
correct detail identity, close-button and Escape behavior, focus restoration,
gallery loading, no page/dialog horizontal overflow and a presentation-only
12-option fixture. The twelve fixture rows do not represent twelve live suppliers.
Screenshots/report are in ignored `work/sandbox-ecommerce/`.

Changes are local until committed and deployed. Existing evidence, matching,
consent, checkout and supplier approval rules are unchanged by the presentation.
