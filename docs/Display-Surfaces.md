# Agentibe — Separate Display Surfaces

Updated 10 November 2026 · v0.7.0

Run npm start (restart the previous server), then use:

| Surface | Local address | Composition |
|---|---|---|
| Website | http://127.0.0.1:4173/ | Full landing page, wide workspace and responsive browser layout. |
| Phone app | http://127.0.0.1:4173/mobile | Starts with buying, single-column forms, bottom navigation, safe-area spacing and no desktop sidebar. Installed web-app start URL uses this surface. |
| Desktop companion / plugin | http://127.0.0.1:4173/companion | Compact 460px panel, direct buying entry and reduced navigation; a web preview of the future OS companion. |
| Browser extension | http://127.0.0.1:4173/extension-preview | Compact popup composition; the actual extension folder shares these assets and uses a 390px popup. |

Open http://127.0.0.1:4173/display-checks for links to each view. Inspect the phone at 320px and 390px widths as well as on a real phone. A localhost URL on another device refers to that device, so actual phone access needs a separately configured secure development/deployment address; the server currently binds to this computer only.

Phone, companion and extension start at the buyer brief while the website starts at the landing page. Buyer/supplier/plan navigation remains available in every surface. Phone navigation is fixed at the bottom with room reserved in the document. Cards and forms reflow rather than scaling text. Session plans persist when switching roles in the same tab; separate tabs/device contexts do not synchronize without account services.

The PWA manifest now starts at /mobile#buy; the service-worker shell cache is versioned to include the mobile route. Other installed clients may need reopening/updating. The extension bundle was refreshed. No broad browsing permission, content script, native OS overlay or page-reading capability was added. The local extension preview can call development endpoints; the actual chrome-extension build still explicitly blocks live server requests until its connection is configured.

## Verification

All 50 automated backend/request-handler checks pass, including surface declarations and route availability. Chrome launch succeeded but navigation and subsequent local-render checks timed out in this environment. Visual appearance, keyboard behavior, overflow and actual extension/PWA installation are therefore NOT certified. No browser screenshots were accepted as verified evidence. Inspect these views before approving visual readiness.

Native phone binaries, app-store packages and an installed desktop companion are not built by these layout changes. Separate appearance does not imply completed platform integration or live supplier/payment services.

## Public website separation — v0.8.0

The root / is now the product showcase, not the buying workspace. Interactive buying/supplying stays at /commerce; phone/companion/extension routes remain distinct. Website download cards show actual release status. The extension development ZIP is available; desktop/native mobile downloads are not yet built. 51 tests pass; no new browser visual verification claimed.
