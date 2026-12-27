# Architecture and extension points

## Public flow

App.tsx owns routes and the shared navigation/footer. Admin routes load lazily. Home renders its hero immediately while featured data loads independently. Home reads at most six isFeatured works and a bounded urban showcase. Urban Sketchbook uses two static image strips around a static feature, preferring up to twelve curated sketches, then categorized sketches, and otherwise portfolio previews. Urban Sketchbook links to /works?category=urban-sketches.

With normalized records and a ready catalog, Works applies categoryKey, mediums array membership and numeric year filters in Firestore, orders by year descending and fetches 12 records at a time using document-snapshot cursors. This avoids ambiguous cursors when multiple works share a year. IntersectionObserver fetches near the end; Load more remains available as a fallback. Filter changes reset the cursor and discard stale results. Filters live in the URL. In-memory query caching deduplicates concurrent requests for two minutes, including React Strict Mode requests. Gallery page/scroll state is restored on Back navigation for the same cache interval. No customer data is stored in this public cache.

Before migration (or if a composite index is missing), the compatibility path caches the legacy artwork metadata once, derives numeric year options and canonical metadata, handles string years and raw categories, and renders filtered artwork in 12-card batches. This preserves the existing site without backend writes; it does not reduce the initial Firestore record reads until migration is completed. Images still lazy-load independently.

gallery/catalog is a compact public document containing categories, mediums, numeric years, ready, taxonomyVersion and updatedAt. It supplies options from the complete collection rather than the currently loaded page. Admin artwork saves and deletes rebuild the catalog from the full collection. Add/Edit and public Category/Medium filters use the predefined options in src/config/artwork-taxonomy.json. Style and format use the same shared file. New choices are added centrally, with stable IDs. Catalog readiness requires taxonomy version 2. Failed catalog reads do not block the gallery.

## Artwork data

myWorks: title, description, numeric year, category (display label), categoryKey (normalized slug), size, imageLink, thumbLink, smallLink, imageWidth, imageHeight, originalLink, storagePaths, instaPostLink, isFeatured. Taxonomy fields: mediums (multiple IDs), medium (display summary), style, format, taxonomyVersion and legacyCategory. Optional sketch fields: location, sketchDate (YYYY-MM-DD), story, isUrbanFeatured. Use category Urban Sketches for sketches; medium describes materials independently. isUrbanFeatured is explicit curation; select it only for Urban Sketches.

commissionWorks and testimonials retain their existing fields and gain the same optional image variant metadata. faqs stores question/answer. orders stores the submitted brief/contact fields, private reference image URLs, storagePaths and insertedOn. contacts stores contact messages and timestamps. Firebase access rules remain the enforcement boundary.

## Image pipeline

lib/images.ts validates JPEG/PNG/WebP files up to 15 MB and rejects decoded images above 50 megapixels. Canvas generates WebP variants without upscaling: 360px small, 720px thumbnail, 1800px display (longest edge). Dimensions reserve card space. Each upload uses a UUID under the existing Storage prefix and document ID; the original filename is not used as its identity. Public versions have immutable one-year cache metadata; replacements use new URLs. Private order references resize to a maximum 2200px edge and use private,no-store metadata. Browser/CDN caching behavior still depends on the actual response headers and user cache state.

ArtworkImage selects thumbnail/small sources for cards, lazy loads them, and loads display images on opening the modal. Legacy records fall back to imageLink. A missing thumbnail falls back to the display version, then offers Retry. Original uploads are kept separately and are not downloaded by gallery cards or modals.

Upload failures remove attempted new objects where permitted. Admin saves reuse their document ID and completed upload after uncertain database errors. Definitive database rejections trigger cleanup. Successful replacements retain old objects for rollback; old-object garbage collection is deliberately manual because legacy paths may be shared. Orders reuse their ID and successful reference uploads on retry. Closing a tab mid-upload can still leave orphan objects; review these through the Storage console. EmailJS remains a best-effort notification after the record is saved; reliable server-side notifications are a separate enhancement.

## Styling and assets

ThemeContext provides light/dark/surprise themes through CSS variables. Component CSS is global, so scope new selectors. Works uses a responsive CSS grid in row order and native buttons for keyboard access. The gallery remains sorted by numeric artwork year descending, including the legacy compatibility path. Shared image states and gallery skeletons have explicit accessible labels. The hero has mobile and desktop WebP files; below-fold static images load lazily. Bootstrap comes from the npm stylesheet only. Font Awesome registers the specific string icons used by existing components.

## Shared taxonomy and batch migration

lib/taxonomy.js is the shared ES module for inference and validation. The CLI adapter scripts/lib/taxonomy.cjs uses the existing TypeScript compiler to load that same source as CommonJS in memory. No duplicate classification rules are maintained. See ARTWORK-TAXONOMY.md for choices and ARTWORK-MIGRATION.md for the preview/apply/rollback workflow.

## Multiple artwork photos

See MULTI-IMAGE-WORKS.md. lib/artworkImages.ts resolves images, the gallery cover and the selected featured photo, including imageLink-only records. useArtworkEntry handles sequential variant uploads and resumable multi-image saves; the existing useImageEntry remains for other image-backed entries. NewWork uses ArtworkPhotos for file/cover/featured selection. Works mounts ArtworkDetail only after selecting a work. ArtworkViewer keeps one full display image active, with thumbnail and manual keyboard/arrow navigation. Image sizing preserves the natural ratio inside a larger viewport-aware detail dialog. Cover projection preserves legacy image fields; Home and Urban explicitly resolve the featured photo.
