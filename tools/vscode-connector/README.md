# Agentibe Website Connector

Connect your supplier website to Agentibe from VS Code. Requires an Agentibe
supplier account, an owned registered website, Node.js 22+ and npm.

## Connect a Node website

1. Open the actual website project in a trusted VS Code workspace.
2. Open the Command Palette and choose **Agentibe: Connect This Website**.
3. Review the installation confirmation. The guided terminal asks for your
   Agentibe HTTPS address, supplier sign-in and any two-factor code privately.
4. Select your registered website, review permissions and provide your real
   product/service catalogue. Keep `.env.agentibe` private and out of Git.
5. Deploy/restart your website with its server secrets and catalogue, then run
   the deployed known-item connection test in the supplier dashboard.

Supported: standalone npm Node/Express projects and Next.js App Router running
on Node. Node/Express uses a separate loopback connector behind your HTTPS
gateway. This does not automatically discover your database or configure your
hosting gateway. Edge/static export, Pages Router, monorepos and other package
managers are not supported by this installer.

The catalogue is an owner-maintained JSON snapshot. Installation alone does not
activate your supplier account, enable payments or guarantee buyer enquiries.

## WordPress and WooCommerce

Choose **Agentibe: WordPress Installation Guide**. Download the WordPress ZIP,
install it using WordPress Admin → Plugins → Add New → Upload Plugin, then follow
the pairing and deployed connection checks. VS Code is not required for WordPress.

## Maintenance and privacy

Commands include **Check Local Connector**, **Update Local Connector** and
**Disconnect Local Connector**. Local checks do not certify your production site.
Disconnect uses the installer's explicit removal/revocation flow.

The extension has no telemetry and does not collect passwords or tokens. The
bundled installer talks to the Agentibe address you choose and saves a website
credential in the project's server-only `.env.agentibe`. Use only a trusted
Agentibe address. Never paste credentials into GitHub issues or VS Code settings.

Download only official packages from https://github.com/Topreach/agentibe/releases.
Marketplace publication is separate from GitHub distribution.
