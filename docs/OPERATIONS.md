# Firebase setup, migration and deployment

## Before rollout

Use a staging Firebase project first. Register a Firebase web application, populate the seven REACT_APP_FIREBASE_* variables from .env.example, enable the existing email/password admin provider and authorize localhost plus the production hostname. These browser settings are not a substitute for access rules. Do not put service-account credentials in the frontend.

Review the deployed Firestore/Storage rules with your existing admin policy. This repository does not know your admin UID/claims and therefore does not overwrite rules. Required permissions:

- Public: read myWorks, commissionWorks, testimonials and faqs; read only gallery/catalog (no customer records).
- Authorized admin: content CRUD and write gallery/catalog.
- Public enquiries: only validated creates/writes for the intended order/contact flow, with no public list/read permissions. The idempotent order setDoc retry may require a carefully restricted same-record update policy or a server endpoint; do not broadly open order updates. Validate the deployed policy in staging before enabling submissions.
- Storage: authorized admin writes under images, commissionWorkImages and testimonialImages, including UUID subdirectories. Public image reads according to your existing policy. Anonymous reference uploads only under orders/images, with appropriate size/type validation, abuse controls and scoped cleanup rights. Client-side validation alone is insufficient. Download URLs are bearer links; private cache headers do not provide authorization.

Deploy the index definitions in firestore.indexes.json through your existing Firebase deployment configuration, or run npx firebase-tools deploy --only firestore:indexes --config firebase.gallery.json --project YOUR_STAGING_PROJECT after signing in. Review the selected project before deployment. Wait until indexes finish building. The gallery requires categoryKey/year. Featured queries use a single-field equality plus a limit so existing Home artwork continues loading before composite indexes are deployed. Additional featured/year indexes are included for future ordering. The combined category/year filter uses the categoryKey/year index. Add a firebase.json entry pointing firestore.indexes at this file only within your existing deployment configuration; this repo does not replace a possibly externally managed setup.

For browser migration, configure the Storage bucket CORS policy to permit GET from your staging/local/production origins. Do not disable Storage authorization. If a legacy image host denies cross-origin access, re-upload its original through the admin editor instead.

## Existing artwork migration

1. Sign into /admin and open Gallery tools (/admin/gallery-tools).
2. Review existing entries. This reads artwork/commission/testimonial records in 50-document batches without changing them.
3. Download the metadata JSON backup before applying. Keep it private; it may contain client review metadata and bearer image URLs.
4. Apply migration. This is a live write operation using your signed-in admin. It creates variants for unconverted images, normalizes category keys and numeric years, retains legacyImageLink, and rebuilds gallery/catalog only when all entries succeed. Original Storage objects remain available for rollback.
5. Review each log entry. Correct missing/invalid years, unsupported files, CORS failures or denied permissions and rerun Review then Apply. Already converted images are skipped; failed entries are retried. Do not edit artwork concurrently while this reviewed snapshot is being applied.
6. Open Works, try every category/year combination, and inspect several legacy artwork details. Confirm thumbnails load in Network and that display versions load when a modal opens.

No migration has been automatically run against production. Image dimension/category metadata for existing records remains unchanged until this operator step succeeds. Until then the compatibility path reads the legacy metadata once and filters/paginates it in memory, while large originals may remain in use. The server-paginated mode requires complete numeric year fields; the compatibility path continues including legacy entries.

For rollback restore the reviewed Firestore field values from the backup and deploy the previous frontend. Old Storage objects were not deleted. Newly created UUID prefixes can be removed only after verifying no record references them. Backups should be retained through acceptance.

## Adding urban sketches

Add/Edit Work: category Urban Sketches, year, medium, location, sketch date and story. Choose an image; variants are automatic. Select Feature in Home Urban Sketchbook for up to twelve curated entries. Is Featured independently controls the general featured section. Artwork saves and deletes automatically rebuild the filter catalog. Gallery tools can rebuild it manually if an update fails.

## Deployment and troubleshooting

Run npm ci, npm run typecheck, npm run test:ci, npm run build and npm run test:e2e. Deploy build/ with your normal static hosting pipeline; configure all non-asset routes to serve index.html. The existing GitHub Pages hash-based 404 redirect is incompatible with BrowserRouter; use hosting with a proper SPA rewrite or configure a path-preserving Pages fallback before deployment. Netlify's copied netlify.toml contains the SPA rewrite.

- Missing index: the public gallery uses its legacy compatibility path. Deploy the definitions and wait for readiness to enable server-side pagination.
- Filter options unavailable: verify public read access to gallery/catalog and rebuild it using the admin tool.
- Image upload failure: check Storage rules, file size/type, connectivity and cleanup permissions. The form preserves values for retry.
- Large legacy images: complete the migration or re-upload those records.
- Firebase settings changed: restart npm start; production settings are baked into the build.
- No sketches on Home: add Urban Sketches and enable their dedicated curation checkbox.
- Existing dependency peer conflict: npm ci reads .npmrc. Do not downgrade React to satisfy obsolete table dependencies.

Production timings depend on the actual artwork inventory, network and cache state. Recheck transferred bytes and request counts in a cold browser and on a repeat visit after migration; do not equate fewer records with a measured latency improvement.

## Defined artwork fields and CLI migration

The updated editor uses predefined Category/Collection, multiple Medium/Materials, Style/Technique, Format and Year choices. See ARTWORK-TAXONOMY.md for all choices. The CLI in ARTWORK-MIGRATION.md provides a locally prepared 34-work plan with backup, image variants, conflict checking, resumable apply and rollback. Default CLI operation performs no remote writes. No live migration has been applied during development.
