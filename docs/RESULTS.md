# Implementation and verification results

Final branch scope and current validation: [Branch changes](BRANCH-CHANGES.md). The sections below retain intermediate measurements and rollout states.

For the subsequent filter/carousel redesign and latest test counts, see [Visual refresh](VISUAL-REFRESH.md).

Branch: feature/gallery-performance-urban-sketches, created from local master at 8022858b2719df42671f775d4dd8fc2b3da14ac9. Changes are local and uncommitted; no remote push or production deployment was performed.

## Delivered

- UUID image paths for artwork, commissions, testimonials and order references.
- Shared JPEG/PNG/WebP validation, automatic 360/720/1800px public variants, reserved loading space, responsive sources, lazy loading, fallback and retry states.
- Separate 2200px private reference processing with private/no-store cache metadata.
- Upload progress, duplicate-save guards, preserved form values, stable IDs and upload reuse on retry, partial-failure cleanup and safe handling of uncertain writes.
- Dynamic category/year filters, shared category suggestions in the artwork editor, custom-category support, shareable URLs and 12-card incremental loading.
- Query caching and Back-navigation restoration, plus server cursor pagination after the catalog is normalized. Existing legacy data remains immediately usable through the compatibility path.
- Curated Urban Sketchbook on Home; optional medium/location/date/story fields and a dedicated Home curation checkbox in Add/Edit Work.
- Original site fonts/theme tokens, restored navigation alignment, responsive layout and existing light/dark colors.
- Compressed static hero, removal of duplicate external framework resources and lazy admin bundles.
- Authenticated migration/review/backup tool, index definitions, environment template, architecture/setup/operations documentation and regression tests.

## Measured comparison

| Measure | Before | After | Result |
| --- | ---: | ---: | --- |
| Main JavaScript, gzip using the same Node compression settings | 637897 bytes | 327001 bytes | 48.7% smaller |
| Desktop hero | 1676978 bytes | 103306 bytes | 93.8% smaller |
| Mobile hero | 1676978 bytes | 43116 bytes | 97.4% smaller |
| Duplicate external framework stylesheets | 4 | 0 | Bootstrap/icon resources now come from npm |
| Existing gallery artwork images | 34 loaded | 34 loaded | No missing works or image failures |
| Gallery rendering | All records at once | 12 cards per batch | Automatic loading plus Load more fallback |

The live Firebase data currently uses string years and lacks normalized category keys. Compatibility mode reads and caches the full legacy metadata once, then filters and renders it in batches. This is NOT a measured reduction in initial Firestore document reads. The normalized mode uses a compact catalog plus 12-document cursor queries. Existing Firebase image bytes remain unchanged until the admin migration generates variants; the smaller hero and JavaScript are immediate improvements. No unsupported latency or Firebase billing savings are claimed.

## Test output

TypeScript: passed (tsc --noEmit).

ESLint: passed, zero errors and zero warnings allowed (eslint src --ext .ts,.tsx --no-cache --max-warnings=0).

Production build: compiled successfully with CI checks enabled. A final clean build disabled generated webpack caching for that invocation after stale cache diagnostics were observed. Existing Create React App/Babel and Browserslist tooling advisories remain; they did not cause compile failures.

Unit/component suite: 34 passed, 0 failed, 9 suites. Full output: test-results.json.

Browser suite: 8 passed, 0 failed. Includes Home/urban link, URL filter state and clearing, mobile overflow and smaller hero, admin access gating, full-gallery image audit, public-page image loading, light/dark theme tokens and live Graphite/2024 filtering against existing Firebase data.

Full gallery audit: 34/34 artwork images loaded, zero failures. This audit scrolls through every card, counts duplicate-titled records separately and handles images appended during automatic pagination.

Public-page image-element audits: /: 24; /orders: 24; /about: 4; /contact: 4. Counts can include carousel clones. These checks found no uncaught application exceptions. Upload/database failure tests use mocks and do not send actual orders or modify production artwork.

Raw measurements and audit summaries: verification-summary.json and comparison.json. Desktop before/after screenshots are in screenshots/. The Playwright HTML report is ../playwright-report/index.html.

## Remaining rollout steps

1. Use a staging Firebase project to verify authenticated uploads, Storage cleanup permissions and catalog writes with the deployed rules. No live authenticated mutation was performed during this task.
2. Deploy firestore.indexes.json through your Firebase setup (firebase.gallery.json is supplied for index-only deployment).
3. Open /admin/gallery-tools, Review, download the metadata backup, then Apply to normalize existing records and generate thumbnails. Review any CORS/permission failures. Old Storage objects are retained.
4. Add the urban sketch artwork and enable its dedicated Home curation checkbox. No sketch images were supplied or fabricated.

Filters and the existing gallery work now through compatibility mode. Backfilling optimized versions of existing Firebase images and activating server-side metadata pagination are operator-controlled rollout steps, not already-completed live changes.

## Defined artwork fields and migration follow-up

Add/Edit Work now use a shared set of 13 categories, 16 media, 13 styles and 9 formats, plus a year dropdown. Medium supports multiple selections, and Works has an independent Medium filter with backwards compatibility for older material-category links. Full option lists are in ARTWORK-TAXONOMY.md.

Validation: 51 unit/component tests and 17 migration checks passed; TypeScript and uncached ESLint passed. Five production Chromium checks passed, including all 34 live gallery images (zero failures), direct-link/reset behavior, live medium/year filtering, theme/mobile fit and cached-thumbnail opacity. A later CSS refinement gives mobile Category its own row. Test details are in taxonomy-results.json and taxonomy-image-audit.json. Existing CRA Babel/Browserlist dependency notices remain warnings.

The read-only migration prepared 102 image variants for 34 works, with zero failures, and verified all prepared file hashes. Source images totaled 29,810,997 bytes; 720px thumbnails totaled 1,394,134 bytes (95.3% smaller). These are local image sizes, not measured production page timings. No Firebase writes were performed. See ARTWORK-MIGRATION.md for the authenticated apply/rollback commands. Unknown subject collections remain Uncategorized and original labels remain available.

## Multiple images, character categories and artwork details

Expanded the predefined category list from 13 to 19. Add/Edit now supports up to 10 images per work, one gallery cover and an independent featured image. The work-level featured toggle remains authoritative. Works detail displays all images and formatted populated facts, with empty/unspecified fields hidden. Single-image records work without migration. The Bootstrap detail portal explicitly inherits the active theme.

Validation: 69 unit/component tests and 19 migration checks pass; production build, TypeScript and uncached ESLint pass. Five final production Chromium checks pass, including all 33 current gallery images with zero failures and dark/mobile details. The isolated browser check also passes selection, multiple-image rendering, file addition/removal and light/dark/mobile styling. Upload/save/retry writes are mocked; no live test artwork was created. See multi-image-results.json and MULTI-IMAGE-WORKS.md for evidence and workflow.

## Admin Works table and content audit

Kept Category, Medium and Year as public filters. Admin Works now shows cover previews, medium, style, format/size, image counts and cover/featured positions, and Home/Sketchbook featured destinations. Table scrolling is contained on smaller screens. Existing add/edit/delete callbacks remain unchanged.

72 unit/component tests, TypeScript, uncached ESLint and the production build pass. All 33 current artwork preview images were downloaded successfully for the visual audit. The actual table component is exercised in the local Chromium fixture; authenticated admin writes were not performed.

ARTWORK-CONTENT-REVIEW.md and its JSON companion contain proposals for all 33 descriptions and five possible merge groups. User-confirmed distinct Priyal Gor works are excluded from merging. No descriptions, fields, images or records were changed in Firebase; approval is required before the proposed content changes.

## Approved content cleanup applied

The user-approved update was applied as a single atomic Firestore transaction: 33 posts became 28 works; five redundant posts retired; all 33 images and original Storage objects remain. Scarce uses 2018, confirmed sizes and pencil brand are corrected, selected categories changed, titles/spelling normalized, and descriptions retain unique production facts and the poem. Full after-state verification passed and the catalog was rebuilt.

73 application tests, 18 content transaction tests and 19 existing migration tests pass. TypeScript, lint and production build pass. See approved-content-update-results.json and APPROVED-CONTENT-UPDATE.md.

Security finding: Firestore accepted the approved write without Firebase Auth sign-in. Admin write rules need tightening. No rule changes were made in this task.

Final live production-browser verification passed: 28 gallery covers loaded, all 10 images in the five merged detail views loaded, Sonu/Shreya Home featured photos preserved, Anime & Manga filter verified, and zero JavaScript errors. See approved-content-browser-results.json.

## Newest-first grid and larger detail viewer

Works uses row-based chronological display by artwork year descending, with no sort selector. Detail photos stay together in a larger viewer with thumbnails and manual keyboard/arrow controls. The desktop image column is wider, metadata is narrower, and controls share a compact row. Full images retain their natural aspect ratio; mobile keeps the viewer above the artwork information.

78 application tests, TypeScript, lint and production build pass. Production Chromium verified all 28 gallery covers, newest-first visual row order, all 10 merged photos, Home featured selections and category filtering. Six direct checks of the Shreya portrait and presentation photo at desktop, short desktop and mobile sizes verified no clipping; the tested desktop image height increased from about 528px to 728px. No JavaScript errors were detected. See gallery-viewer-results.json and GALLERY-VIEWER.md.

For the final branch scope, full-screen zoom behavior and current validation, see [Branch changes](BRANCH-CHANGES.md). Intermediate results below describe the state at each earlier milestone.
