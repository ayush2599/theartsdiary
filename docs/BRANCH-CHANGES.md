# Gallery, artwork management and image performance

This branch expands The Arts Diary portfolio while retaining existing artwork images and the site theme. See this file for the final scope; earlier dated verification documents record intermediate milestones.

## Visitor experience

- Works are ordered by artwork year, newest first, in a responsive row-based grid. Category, Medium and Year filters share the editor taxonomy and preserve their state in URLs.
- Twelve-card batches load as visitors scroll, with a Load more fallback. Cached queries and image variants reduce repeat work; legacy records retain a compatible read path.
- Home has a curated Urban Sketchbook with two static image strips around a larger image. Mobile shows two images in each strip. Existing portfolio previews remain until sketch images are added.
- Artwork details show one large, uncropped image with thumbnails and manual navigation. Desktop keeps facts beside the viewer; mobile places the entire viewer before the facts. Populated metadata is formatted and empty fields are hidden.
- Clicking the detail image opens a full-viewport viewer. It supports zoom buttons, mouse wheel, dragging, double click, keyboard shortcuts and two-finger pinch/pan. Fit resets zoom. Escape/Close returns to the detail and restores focus. Original image bytes are requested only when this viewer is opened, with a display-image fallback.
- Fixed intermittent faded cached images and light/dark readability. Reduced hero sizes and removed duplicate external framework resources; admin screens load separately.

## Artwork administration

- Shared predefined categories, media, styles, formats and years replace inconsistent typed labels. Works support up to ten photos, one gallery cover and an independently selected Home featured photo.
- Admin lists expose cover previews, medium, style, format/size, photo counts and curation status. Uploads validate inputs, generate WebP sizes, use unique Storage paths, report progress and support retries.
- Artwork thumbnails are separate from display and original images. Public generated sizes are 360, 720 and 1800 pixels; private order references have their own processing and cache policy.

## Existing content and operational tools

- Added backed-up, resumable migration and guarded rollback tools, taxonomy documentation, Firebase index configuration, architecture and operations guidance.
- Applied the user-approved content cleanup: 33 posts became 28 works, all 33 images were retained, and five redundant posts retired. Corrected confirmed dates/sizes/materials, titles and categories while retaining unique descriptions and separate Priyal Gor portraits.
- Generated production output is no longer tracked on the source branch. npm run build and the existing gh-pages deployment command continue generating it locally.

## Verification

- Application suite: 87 tests; migration/content tools: 37 tests.
- TypeScript, uncached ESLint and production compilation.
- Chromium component checks cover admin photo selection, themed layouts, desktop full-screen wheel zoom/pan/focus/Escape and mobile two-finger pinch zoom without page zoom.
- Production gallery audit checks all 28 covers and ten photos across five merged works, newest-year ordering, filters and Home featured choices. Detailed outputs accompany this file.
- Mobile gestures were checked in Chromium device emulation; physical iOS/Android testing was not performed. Existing CRA/Babel and Browserslist tooling advisories remain.

## Operational follow-up

The approved content transaction exposed permissive Firestore write rules; see APPROVED-CONTENT-UPDATE.md. Restricting deployed rules remains a separate operation. No deployment is performed by pushing this source branch. Real new artwork uploads and private order submissions are covered with mocks rather than creating production test content.
