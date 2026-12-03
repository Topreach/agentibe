# API setup guide — resource-page redesign

17 November 2026. Replaced the primary plain-text setup-guide download with a dedicated responsive resource page at /supplier/api-guide?technology=<selected-method>. The supplier workspace opens the matching guide in a separate tab so unsaved connection fields are retained.

Design: forest-green section navigation, compact resource header, technology selector, three clear supplier steps, responsibility cards, developer handoff brief with clipboard feedback, matching code/instruction download, official documentation, compact four-route API reference, expandable JSON example, preparation checklist and troubleshooting by failure type. Supplier and developer responsibilities remain visually distinct. Native platform API authorisation differs from custom adapter mapping/deployment; frontend-only and unknown selections require backend clarification.

The guide contains no credential fields, never fetches supplier secrets and makes no activation/configuration changes. Checklist checks are temporary local preparation state, not verified connection progress. Clipboard rejection has an explicit fallback to downloaded instructions. All technology choices are allowlisted from the shipped registry. Native credentials, custom tokens and supplementary knowledge endpoint requirements remain separately explained. Mobile layouts collapse navigation and stack cards; focus styles, skip link and reduced-motion behavior are included.

Validation: 304 automated tests passed, including all-method handoff content, platform-specific steps and served-page/script/style/registry links. Browser preview host was unavailable, so visual screenshot verification remains pending. No supplier or payment settings changed.
