# Agentibe WordPress/WooCommerce connector 0.2.0

No source editing or terminal command is required for a supported WordPress website.

1. Upload the ZIP in WordPress Plugins > Add New > Upload Plugin, then activate.
2. Open Settings > Agentibe connection, select public service/policy pages and optional business details, then Save public information.
3. In Agentibe Websites & APIs, choose this website's WordPress connector, review API permission and commission terms and create an installation code.
4. Paste the Agentibe HTTPS address and temporary code into the WordPress settings and choose Connect Agentibe.
5. Return to Agentibe and test an exact published product or selected service. Connected is separate from operator activation.

Requirements: HTTPS WordPress, non-Plain permalinks, administrator rights to install/configure and a publicly reachable trusted Agentibe HTTPS service. Remote WordPress cannot call your laptop's private localhost URL. A controlled HTTPS development tunnel is suitable for callback testing; do not expose admin credentials. A local-test-only loopback exception requires both AGENTIBE_ALLOW_LOOPBACK_PAIRING and WordPress local environment; production default rejects private/unsafe remote URLs.

Products are queried from the existing WooCommerce public Store API when a request arrives; no full-catalogue crawl or copied million-product database. Services come only from explicitly selected published, non-password pages, with quotation-based price and unknown availability until supported booking data exists. Product attributes/SKU and optional product images are public supplier claims, not independent verification. Core video attachments and selected service featured images require explicit owner approval. Variable parents do not invent exact variant price/stock; exact variation lookup remains unconfirmed. Custom video/booking extensions and protected catalogue integrations need their own adapters. WordPress multisite is not certified.

The plugin creates a random private read credential and stores its hash only. Agentibe stores the credential encrypted. Pairing binds one connection ID and exact website/endpoint; wrong IDs are rejected. A separate scoped revocation-only credential is stored in protected WordPress settings so deactivation can disconnect without retaining the read secret. Neither secret is printed in normal settings HTML or shared in company facts. Save consent before pairing. No payment, customer/order-account access or automatic sales attribution is authorised by this plugin.

Disconnect or deactivate to disable local reads immediately. Remote revocation is attempted with a short timeout; if Agentibe is offline, disconnect there when reachable. The active plugin retains pending remote revocation context for a retry. Deleting removes only connector settings, never products, pages or Agentibe transaction history. Deactivate/disconnect first if deleting while the remote service is unreachable.

Private updates: while active and configured, the plugin reads release metadata only from the approved Agentibe origin and exposes newer versions through WordPress's Update URI mechanism. Downloads must use the exact versioned URL on that origin and match SHA256. No redirects or automatic unreviewed updates. The .invalid Update URI is a stable plugin identifier/hook namespace; it is not a network update host. The actual channel is the paired Agentibe service. A ZIP alone or an unconfigured service does not provide automatic updates. Inactive/unpaired plugins can be updated manually with an authorised ZIP. Back up and test updates; no universal host/extension rollback guarantee is claimed.

Uses the current Agentibe universal v2 routes under /wp-json/agentibe/v2/. Installation and search do not verify business reliability or activate live buyer searches. Standard WordPress/WooCommerce hosting and external merchant pilots remain separate deployment validation. No public WordPress.org listing is claimed.
