# Supplier videos in buyer results

Approved video media is rendered inside the existing buyer offer cards for goods
and services. The API must return a `video` media item with a public HTTPS URL,
and both supplier display permission and operator/registry media approval must be
present. The existing offer projection removes unapproved media. This feature
does not scrape arbitrary website pages or discover hidden/private videos.

Supported playback:

- Direct `.mp4` and `.webm` HTTPS URLs use native controls and inline playback.
- YouTube watch, short, share and embed links normalize to youtube-nocookie embeds.
- Vimeo numeric public links and player links normalize to Vimeo's player.
- Other HTTPS sources keep a source link instead of executing arbitrary HTML.

No third-party player is created before **Load supplier video** is clicked.
Closing it removes its source/frame. Starting a direct video pauses other direct
supplier videos. Players have accessible names and responsive dimensions; actual
captions depend on the supplier/provider. A source link remains visible for errors,
unsupported codecs, blocked embedding or permission failures. This does not bypass
DRM, account login, paywalls or provider restrictions. URLs with credentials,
non-HTTPS URLs, literal IP addresses and local/internal hostnames are refused.

Direct media must support browser playback, HTTPS and anonymous CORS access.
Extensionless signed media endpoints, HLS/DASH manifests and private Vimeo path
links are not automatically embedded. A supported direct URL can include query
parameters. Browser codec support varies, particularly across iOS and Android.
Video is loaded directly from the provider, without Agentibe server credentials or
a video-proxy endpoint. The buyer is informed that loading contacts the provider.

The web CSP allows HTTPS media, and frames only from youtube-nocookie and Vimeo's
player. Native web packaging includes the matching policy. The existing scripts,
object, form and ancestor restrictions remain. Any additional reverse-proxy CSP
must agree with this policy. Test production headers after deployment.

Verification:

```powershell
node --test test/buyer-video.test.mjs
npm --prefix mobile run test:buyer:video
npm run test:sandbox:connections
```

The video suite runs on desktop and phone layouts. Its native-playback clip is an
original silent animated canvas recording; it does not use external music or
protected footage. Provider frames are simulated, so these checks do not certify
YouTube/Vimeo availability, device codec support or embedding permission for an
actual supplier video. Service normalization tests confirm display-rights gates.
The connection matrix checks rich API video URLs reach actual buyer result cards
without loading them automatically. Synthetic catalogue demo-video URLs need a
real playable asset before a manual viewer can watch them.

Changes are local until committed and deployed. Store/native releases require
their normal rebuild and device acceptance; website deployment alone does not
update installed native packages.
