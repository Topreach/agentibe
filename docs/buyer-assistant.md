# Agentibe — Buyer Assistant chat and picture requests

Implemented 12 November 2026 in C:/Users/DELL/Agentify-VSCode.

## Buyer experience

Replaced the one-shot request editor with a conversational writing space: an Agentibe Buyer Assistant header, welcome starters, user/assistant message thread, expandable textarea, plus-button picture attachment, image preview/removal and arrow send control. Enter sends; Shift+Enter adds a line. Buyers can also paste image files or drag them onto the composer. The assistant receives the conversation context and updates a separate live brief canvas after each response. This uses Agentibe's own green styling and accessible HTML, without copying ChatGPT branding.

Buyers can upload a reference image, ask what can be identified, answer follow-up questions, and revise quantity, supplier location, budget or other requirements in the same conversation. Sending a message or image never searches suppliers. A new message invalidates the prior brief's search controls until a response is received. Buyer confirmation remains required for the separate search action, and the existing first-guest-search/account gate remains enforced. Supplier navigation and accounts stay isolated; My plan remains removed.

## Images, context and grounding

The local app accepts up to three PNG/JPEG/WebP images per conversation, at most 2 MiB each. Both client and server validate limits; the server checks file signatures and accepts only supplied data URLs, not remote image URLs. The chat endpoint has a separate bounded upload allowance; ordinary API endpoints retain their existing smaller JSON limit. Images are sent to the approved server-side OpenAI connection only when the buyer sends a message.

Responses use a strict schema containing conversational reply, structured brief and optional tentative visual observations. Structured requirements other than category require exact evidence from buyer messages; previous assistant text and image text cannot establish buyer-confirmed quantity, budget, location or transaction. Unknown values remain unknown. Unsupported numerical measurements in optional image observations are discarded, and the assistant asks for confirmation while retaining the grounded brief. Excessive question lists are reduced to a concise clarification response. Exact brand/model, dimensions, condition, authenticity, price, stock and supplier reliability are not established by a picture.

The server receives at most 16 messages and 12,000 total message characters per conversation; each message is bounded to 2,000 characters. Lightweight vision is used for broad reference-image interpretation, so fine details require buyer/supplier confirmation. Chat uses the configured OpenAI model or the existing gpt-5-mini default, with store:false. No tools search suppliers during conversation.

Images remain in tab memory, are not saved in the application database or browser storage, and must be reattached after reload for image-based follow-ups. Conversation text is retained in browser session storage for reload/login continuity. Signing out clears it; New request resets the thread and attachments. Account history remains a history of searches, not a cloud-synchronised archive of complete chat threads/images. Provider data handling follows the connected API service; store:false is not a promise of zero provider retention.

## Validation

- Actual OpenAI vision requests were made with an original, non-private illustrative website photograph containing a laptop. The final pipeline returned a reply and goods brief, left order quantity unknown and required buyer review. During development, one repeat request timed out and another surfaced unsupported size estimates; optional observation handling was adjusted and the final live check succeeded.
- Added four tests covering bounded conversations/file signatures, tentative observations and unsupported measurements, turn/image transport with grounded evidence, and the larger same-origin upload endpoint. All 155 tests passed.
- Edge verified image preview/removal, rejected file type, multi-turn context and retained image context, brief update to a new quantity, no automatic search, explicit confirmed search, retry without duplicate messages, stale-search prevention, new-conversation reset and logout clearing local text. Four surfaces at 1440/768/390/320px had no horizontal overflow or page errors. Desktop/mobile screenshots were visually inspected.

## Source and remaining limits

New files: backend/src/buyer-conversation.mjs, public/buyer-chat.js, matching extension script, conversation tests and this setup note. Updated app HTML/CSS/JS, role script and preview-server route. Portable source/ZIP and development extension package are synchronized without credentials or runtime accounts. Backups are under work/buyer-chat-before.

The installed extension still needs its backend/auth-origin connection for live AI; the local website/mobile/companion previews use the local server. Live supplier coverage, Google OAuth activation and mail-based account recovery/verification remain as previously documented. Existing API failures retain the conversation and offer retry; there is no simulated AI success fallback.

Source: [Official OpenAI images and vision guide](https://developers.openai.com/api/docs/guides/images-vision). Revision: 12 November 2026 — conversational, multimodal buyer interaction supersedes the one-shot prompt composer; review-before-search and separate roles remain confirmed.
