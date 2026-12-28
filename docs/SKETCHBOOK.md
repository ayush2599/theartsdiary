# Three.js artwork sketchbook

Branch: `feature/threejs-sketchbook`, based on merged master `e08906b`.

Open `/works?view=sketchbook`, or use the Grid / Sketchbook control on Works. Filters apply to both views and stay in the URL. Grid remains newest-year first. The book defaults to the oldest artwork year. Use **Read from → Newest first** to close the spread, turn the complete book over to its back cover, then open it in reverse. Switching back returns through the front cover. The preference is stored as `bookOrder=newest` in the URL and survives filter changes. Within each order, ties use a supplied sketch date, then a stable record ID. Each work contributes its selected cover image. Click the artwork or caption to open the existing multi-image detail and full-screen viewer.

## The book

- Cloth-textured cover with the existing Arts Diary logo, foil-style typography, opening hinge, bound spine, ribbon, warm paper and soft shadows.
- Real instanced sheets and individual edge contours on both sides. Stack depth transfers from right to left as the reader advances. Covers stay directly underneath their stacks.
- A curved sheet turns over the binding. The book rotates first when the next cover image has a different orientation, then reveals the new artwork.
- Artwork fits fully at its original aspect ratio. A narrow gradient along the outer 2.5% blends the image edges into the paper; the centre remains opaque and unfiltered. Stored images, grid and detail viewing are unaffected.
- The facing page uses the current artwork title, year, medium, collection, dimensions and an existing story/description excerpt. Missing facts are hidden. The excerpt is display-only; descriptions are not rewritten. A compact facts line remains available on mobile, where the book focuses on the artwork page.
- Portrait: swipe left for next and right for previous when reading oldest first; these gestures reverse when reading newest first. Landscape: swipe up for next and down for previous in either order. Arrows change direction with the book. Keyboard arrows, Home and End are also available.
- A short browser-generated, non-musical paper rustle plays on turns after interaction. Sound on/off is remembered locally. No audio file is fetched or played on page load. Audio denial cannot block navigation.
- Reduced-motion mode removes rotation and flip movement. Loading/retry, no-results, image-failure and unsupported/lost WebGL states provide recovery and access to the grid.

## Rendering and performance

Three.js WebGL draws the cover, paper, binding, shadows and bending sheet. Its CSS3D renderer uses the same camera and deformation for the printed artwork. This is intentional: existing Firebase download images display normally but do not provide the CORS access needed for WebGL image textures. Artwork remains in normal browser image elements, preserving its colours and avoiding changes to Storage CORS or security rules. Only locally generated cover/paper graphics become canvas textures.

A turn uses 32 narrow print strips following the curved mesh. The rendering pipeline warms before timed motion. Page-edge blending uses gradients rather than a separate compositing mask on each strip. The renderer sleeps when idle, caps device pixel ratio at two, and releases contexts, geometry, materials, textures, observers, pending images, animation frames and audio on unmount.

The Three.js scene is lazy-loaded only after selecting Sketchbook. The existing grid does not construct a WebGL or audio context. Complete artwork metadata is required to establish the oldest-first sequence: opening the book reads the collection once through the existing two-minute cache and filters that metadata locally. This is a deliberate full metadata read, not a claim of lower first-open Firestore reads. Display images load on demand with adjacent-page preloading and a bounded five-entry image cache. Originals are still reserved for explicit full-screen inspection.

Three.js and its matching types are pinned to 0.170.0 to remain compatible with the repository's TypeScript 4.9 toolchain. No Firebase content, Storage configuration or access rules are changed by this feature. The urban-sketch map remains a later feature.

## Verification

Run from the project directory with Node installed. On Windows, use `npm.cmd` if execution policy blocks `npm.ps1`.

- `npm.cmd run test:ci` — application and component regression suite.
- `npm.cmd run typecheck` — TypeScript.
- `node node_modules/eslint/bin/eslint.js src --ext .ts,.tsx,.js --no-cache --max-warnings=0` — source lint.
- `npm.cmd run build` — production compilation.
- `npm.cmd run test:sketchbook:live` — run the live collection assertions against the preview on port 3000; set `SKETCHBOOK_URL` for another address.
- `npm.cmd run test:sketchbook` — real Three.js desktop/mobile browser fixture, no Firebase writes.
- `npm.cmd run test:e2e -- tests/e2e/sketchbook.spec.cjs --reporter=list` — production site audit using the configured Firebase collection.

`sketchbook-test-results.json`, `sketchbook-browser-results.json` and `sketchbook-live-results.json` contain the latest completed results. Fixture screenshots cover the front and back covers, portrait, landscape, dark theme, reading-order selector and both reading orders on desktop and mobile. Checks include image proportions and bounds, rotation before the turn, changing paper-stack depth, touch navigation, mute controls, sound duration/levels, reduced motion, idle rendering, cleanup and error recovery.

Mobile gestures use Chromium device emulation. Physical iOS/Android testing and measured frame rates on those devices are outside these results. Software-rendered Chromium screenshots establish behavior and appearance, not a universal frame-rate guarantee.

Final application validation: **110 tests passed in 24 suites**, with TypeScript, uncached ESLint and the clean production build passing. Desktop/mobile fixture checks pass without console errors, including intermediate curved frames, changing paper stacks, up/down landscape touch gestures, image fit, edge blending, sound levels/mute, idle rendering, resource cleanup and failure recovery. Browser playback uses full Chromium to avoid a local headless-shell startup problem after an environment pause.

Live optimized-preview audit: **28/28 cover images passed in each reading order**, preserving image proportions and complete page fit. Newest-first exactly reverses the complete oldest-first collection, with descending printed page numbers. Both orientations, filtered editions, clearing filters while preserving reading order, returning to the front cover, detail/full-screen viewing, and return to the newest-first grid all passed with **zero browser errors**. Desktop/mobile fixtures also verify that newest-first artwork stays on the right, the selector matches shared gallery field styles, reverse touch gestures work, and back-cover turnover has intermediate animated frames.

### Reading from the back

Newest-first uses a complete, lifted 180-degree book turnover before opening the back cover. On desktop the artwork stays on the right and its notes stay on the left in both reading orders; mobile continues focusing on the artwork page. Landscape artwork stays below the binding in both orders. Backward turns expose the new notes on the left and reveal the older artwork on the right. Page turns, printed page numbers, paper-stack transfer and portrait gestures reverse together. The progress counter still counts how far you have read through the selected sequence. Text and images remain upright and unmirrored. Closing and reopening preserves the selected entry side.

The **Read from** control shares the exact gallery filter field styles: the label sits inside the tinted frame, with the same corners, border, typography, focus state and theme colours as Category/Medium/Year.
