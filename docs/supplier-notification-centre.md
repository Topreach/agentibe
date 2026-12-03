# Supplier notification centre

17 November 2026. Replaced large notification cards with a responsive, compact activity panel matching the supplier dashboard. Added All activity / Unread filters, unread count/dots, chronological date groups, status icons, accessible close control, readable timestamps, empty states, individual read actions and Mark all as read. Read actions use the existing authenticated persistence endpoint and preserve accurate unread state on partial failure. No deletion or invented activity.

New connection-test notices include their website, actual API test status and returned match count. Zero-match results request product/channel checks; matched results direct suppliers to review before requesting activation. Linked notices offer View connection. Historical notices remain unchanged and unlinked where no website evidence exists.

The connection wizard explicitly retains the Websites & APIs tab after saving/testing; the notification panel is opened through notification controls. Native dialog keyboard dismissal and focus behavior are retained; responsive CSS handles phone sizes. Closed notification dialogs retain native hidden behavior.

Validation: 265 automated tests passed, including notification filtering/escaping, partial failure when marking all read, and integration assertions for website-linked connection-test events. Browser visual verification was unavailable. No live activation or payment processing was enabled.
