# The Arts Diary

React 18 / TypeScript art portfolio and commission-enquiry application. Firebase supplies Authentication, Firestore, Storage and optional browser Analytics. Public pages include Home, Works, Orders, About and Contact. Admin pages manage artwork, testimonials, commission examples and FAQs.

## Local setup

1. Install Node.js (this branch was validated with Node 26.15.1 / npm 11).
2. Run npm ci. The repository .npmrc enables legacy peer resolution for the existing React 16-era table packages; package upgrades are a separate task.
3. Copy .env.example to .env.local and fill in the Firebase web-app settings. Restart the server after changing them. Environment files are ignored by Git.
4. Run npm start and open http://localhost:3000.

## Commands

- npm run typecheck — TypeScript checks.
- npm run test:ci — unit and component regression tests.
- npm run build — production build.
- npx playwright install chromium, then npm run test:e2e — browser checks against the production build.
- npm run optimize:static — reproducibly generate desktop/mobile hero images using Sharp.
- node scripts/preview.cjs build 3101 — local production preview with SPA route fallback.

## Enrichment rollout

Read docs/OPERATIONS.md before deploying this branch. The browser implementation is backward compatible with imageLink-only entries, and filters work with existing records through the legacy compatibility path. Efficient server-side metadata pagination requires normalization, a public filter catalog and Firestore indexes. Existing Firebase records are not changed by building or starting this app.

See docs/ARCHITECTURE.md for the data model and docs/RESULTS.md for measurements and test evidence.

## Artwork dropdowns and batch migration

See [field options](docs/ARTWORK-TAXONOMY.md) and [migration instructions](docs/ARTWORK-MIGRATION.md). Run `npm run test:migration` for migration checks. `npm run migrate:artworks -- --dry-run --prepare-images` prepares a backup and local image variants; only `--apply` writes Firebase.

## Multiple images per work

See [multiple-image workflow and detail fields](docs/MULTI-IMAGE-WORKS.md). Run `npm.cmd run test:artwork-ui` for the isolated Chromium component check. Existing works remain compatible without another migration.

## Approved portfolio cleanup

The approved content batch was applied: 28 active works with all 33 images retained. See [applied corrections and rollback workflow](docs/APPROVED-CONTENT-UPDATE.md) and [verification results](docs/approved-content-update-results.json). `npm.cmd run verify:approved-content` checks the applied plan against Firebase and the production preview.

### Interactive artwork sketchbook

Works now includes a Grid / Sketchbook toggle. The Three.js book opens from a branded cover, presents works oldest first, adapts its orientation, and supports animated page turns, contextual facing-page notes, subtle edge blending and optional paper sounds. See [Sketchbook implementation and verification](docs/SKETCHBOOK.md).
