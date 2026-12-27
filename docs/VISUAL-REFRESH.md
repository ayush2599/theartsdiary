# Static sketch layout and thumbnail correction

The Urban Sketchbook now has two static image strips around the existing larger feature image. The desktop strip sizes and central image size are retained. On mobile each strip shows two images side by side, giving the requested 2 / 1 / 2 arrangement. Carousel code, automatic changes and playback controls have been removed from this section. Portfolio preview selection and actual-sketch curation remain unchanged.

The Works gallery finishes with a quiet line-and-diamond divider rather than an end-of-collection message. The divider follows the theme colors and is decorative for assistive technology.

## Faded-thumbnail fix

The shared image component previously rendered at 65% opacity until its load state became true. A post-render effect could reset that state after an already-cached image had loaded. Images now always render at full opacity. Load state is scoped to the actual source, cached complete/naturalWidth values are checked through the image ref, and no effect resets successful loads. Changing image URLs, missing-thumbnail fallback and retries remain covered by regression tests. Loading-space reservation still works.

## Verification

- Production build, TypeScript and zero-warning lint passed.
- 42 unit/component tests passed across 10 suites.
- Five focused production browser checks passed: mobile gallery loading, static composition and theme/hover contrast, dynamic filters, mobile 2 / 1 / 2 layout, and full-opacity thumbnails after a warm reload.
- The broader production run verified all 34 existing gallery images and 11 browser checks; one mobile screenshot check exceeded its original five-second image timeout. It passed after using an explicit in-view scroll and the normal 20-second network-image allowance. A redundant full rerun stalled and was stopped before the successful focused run.
- An additional direct mobile check confirmed both visible top-strip images were decoded successfully at opacity 1.

Saved previews include screenshots/urban-light.png, screenshots/urban-dark.png, screenshots/urban-mobile.png and screenshots/static-mobile-top-row.png. Raw latest results: static-refinement-results.json and test-results.json.

The local development preview remains http://127.0.0.1:3000. No production artwork records or image files were changed.
