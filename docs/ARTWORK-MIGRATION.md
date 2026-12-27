# Existing artwork migration

The CLI processes all myWorks records in a batch. It uses the same classifier as the Add/Edit forms. It does not touch commissions, orders or testimonials. Default operation only reads Firebase and writes local files.

## Prepared preview

The current prepared plan is migration-artifacts/prepared-v2/plan.json. It covers 34 works, with zero blocked years or image preparation failures. It contains a full metadata backup and 360px, 720px and 1800px WebP variants for each source image. Original image bytes total 29,810,997; 720px thumbnails total 1,394,134, a 95.3% reduction. These are file sizes, not a measured page-load time improvement. Firebase records and Storage are unchanged by preparation.

All 34 old categories describe materials or techniques, so the collection/subject remains Uncategorized. Original labels are retained in legacyCategory. No subject is guessed from an image or title. Not specified is preserved where style or format is unknown. Review summary.json for the ten legacy-label mappings.

## Apply the prepared plan

From the repository terminal:

~~~powershell
npm run migrate:artworks -- --apply migration-artifacts/prepared-v2/plan.json
~~~

Enter your Firebase admin email and password at the terminal prompt. The password is hidden, never logged or saved. Do not paste it into chat or a tracked file. The script reads the Firebase web configuration from .env.local and signs in with Firebase Auth; your existing Firestore and Storage rules must permit that account to manage myWorks, gallery/catalog and images/. No service-account key or weakened rules are required. Use Node 20 or newer.

For a fresh preview, particularly if works changed after this preview:

~~~powershell
npm run migrate:artworks -- --dry-run --prepare-images --out migration-artifacts/fresh-preview
npm run migrate:artworks -- --apply migration-artifacts/fresh-preview/plan.json
~~~

An existing output plan is never overwritten. Omit --prepare-images to inspect only metadata first; apply prepares any missing variants. Add --metadata-only during dry-run to leave image links untouched. --help lists commands. Preview files may contain public image access URLs; migration-artifacts is ignored by Git and should stay local.

## What apply changes

- Splits category into category/categoryKey, mediums (multiple IDs), human-readable medium, style, format and taxonomyVersion; retains legacyCategory and normalizes year to a number.
- Generates/uploads uniquely named image objects. Cards use thumbLink (720px) or smallLink (360px). imageLink points to an 1800px display image, requested when the detail opens. originalLink preserves access to the original source, and legacyImageLink preserves the previous display link. Original Storage objects remain intact.
- Rebuilds gallery/catalog with category, medium and year options. Server pagination requires taxonomy version 2, normalized records, catalog access and the indexes in firestore.indexes.json. Missing setup continues through the existing compatibility path. See OPERATIONS.md for index deployment and permissions.

## Resume and rollback

Each work is committed in a transaction after checking that its metadata has not changed since the backup. Conflicts are skipped and reported, rather than overwriting newer edits. Upload and document checkpoints are saved in checkpoint.json. Run the same apply command to resume after a network failure; completed records and uploaded variants are reused. Keep plan, backup, prepared images and checkpoint together. Do not run two copies against the same plan or edit these files while applying.

~~~powershell
npm run migrate:artworks -- --rollback migration-artifacts/prepared-v2/plan.json
~~~

Rollback restores only fields changed by this migration, using the original values or removing newly introduced fields. It refuses to restore a work if those migrated fields were edited afterwards. Generated Storage objects remain for manual review; rollback does not delete images. After rollback, generate a fresh plan before applying again. A catalog-write permission error can occur after work updates; the saved checkpoint permits a safe rerun once access is fixed.

## Verification boundaries

Automated tests cover every observed legacy label, all defined dropdown combinations, unknown values, backup integrity, conflict comparison, rollback patches, source restrictions and actual Sharp resize output. Add/Edit component tests verify shared choices, legacy prefill, metadata preservation and save behavior. Public browser tests exercise the live read-only gallery. Authenticated uploads/transactions have not been executed against the live project; apply requires your local sign-in.
