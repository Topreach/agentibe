# Agentibe connector distribution

The VS Code extension source is in `tools/vscode-connector`. Its installer reuses
the Node connector's existing sign-in, two-factor, consent and lifecycle flows.
WordPress installation uses the existing WordPress ZIP and pairing guide.

## Build and review

From the repository root, with Node 22+:

```sh
node scripts/build-vscode-connector.mjs
node --test tools/vscode-connector/test/*.test.cjs
cd tools/vscode-connector
npx --yes @vscode/vsce@3.7.1 package --no-dependencies --out agentibe-website-connector.vsix
```

Install the resulting VSIX through VS Code's Extensions menu → Install from VSIX.
Test it in a disposable supported website project, then verify the deployed
connection with a known real item. Do not run install against the Agentibe server
repository merely to test the UI. The automated tests cover launch guards and
argument handling; they do not replace extension-host and real supplier testing.

## GitHub

Run **VS Code supplier connector package** in GitHub Actions to build an artifact.
After reviewing it, create a GitHub Release and attach:

- `agentibe-website-connector.vsix`
- `public/downloads/agentibe-wordpress-connector-0.3.0.zip`
- `public/downloads/agentibe-node-connector.zip`
- SHA256 checksums and supported-platform installation notes

GitHub Releases distributes website connector downloads. A GitHub Marketplace
App is a separate integration for repository access and is not needed for these
installers. Do not grant repository write access simply to download a connector.

## VS Code Marketplace

Create an Agentibe publisher using Microsoft's official publisher management
flow. The manifest currently reserves `agentibe` as the intended publisher ID;
verify that ID is available and owned by you before uploading or publishing.
Build a new VSIX after changing the ID. Upload the reviewed VSIX through the
publisher management page. This workflow only builds packages; it never publishes
automatically and does not need a publishing credential in the repository.

Official guide: https://code.visualstudio.com/api/working-with-extensions/publishing-extension

Publication and full extension-host acceptance are still pending. Do not advertise
a Marketplace install link until the actual listing is live. Ubuntu does not need
an update to use this developer extension; website changes made by its installer
must subsequently be deployed to the website's own hosting environment.
