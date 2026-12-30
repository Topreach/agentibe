# Homepage overview video

The approved homepage keeps its existing hero, then presents a 75-second overview before the detailed buyer and supplier explanations. The old interactive sample form, simulated walkthrough, flow buttons and injected commerce illustration have been removed. Detailed role explanations remain in an expandable section. The hero, confidence section, platform destinations, FAQ and closing section remain intact.

The new section offers visitor-controlled playback, English captions, a transcript, Start a Buying Request and Connect Your Business actions, and a Supplier setup guides link to the existing API guide. It has no autoplay and uses `preload="none"`; browser checks confirm the movie is not requested before the visitor plays it. The poster is a local image. Native controls remain usable without the JavaScript play overlay. The install invitation is suppressed while this section is visible or the video is playing.

The fixed public movie URL supports streaming, HEAD, conditional requests and single byte ranges, including suffix ranges, so viewers can seek without buffering the whole file in the Node process. The same routing is used by the preview and PostgreSQL launchers. Only the three explicit public media paths were added; no arbitrary media directory is exposed.

## Media and editorial status

The current homepage movie, `public/media/agentibe-overview-v2.mp4`, contains English narration for all three sections: vision (0–25 seconds), buyers (25–47 seconds), and suppliers (47–75 seconds). The supplier recording completes the spoken overview through the ending. A versioned movie URL prevents reuse of the earlier cached silent ending; legacy media routes point to the corrected assets. Captions and the transcript cover registration, email verification, connection methods, known-item testing, activation, enquiries, fulfilment and sale-based commission.

Original WAV and continuation files remain private in the ignored work directory. The video uses synthetic offers and accounts. No live supplier registration, email, search, enquiry, purchase or payment was performed for the footage. Word-for-word listening review remains an editorial check; measured audio continuity does not certify wording.

## Verification

- 28 focused source/HTTP checks passed, including streaming ranges, invalid ranges, conditional requests, HEAD, captions MIME type, public metadata, installation behaviour and retained brief handoff.
- 15 browser acceptance cases passed across desktop (1440px), phone (390px) and small phone (320px): section placement, removal of old demos, playback, seeking, captions, keyboard role controls, action destinations, video-error fallback, install dismissal and public destinations.
- Three targeted visual/accessibility checks subsequently passed after refining the mobile heading, button colours and caption size. No tested WCAG A/AA violations or horizontal overflow were reported.

The narration correction additionally passed audio measurements in every two-second window from 47 to 75 seconds, with audible signal throughout. Focused HTTP and browser checks cover the corrected versioned movie.

The transcript uses styled chapter cards, timestamps and numbered buyer/supplier steps, with stacked cards on phones. Its open layout passed desktop, phone and small-phone accessibility checks. The versioned video includes narration throughout all three sections.

The source and public media belong to this release change. Ubuntu deployment is a separate server action; this review does not claim production approval.
