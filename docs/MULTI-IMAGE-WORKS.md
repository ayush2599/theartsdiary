# Multiple images and artwork details

## Add or edit a work

Use Artwork images to select several JPEG, PNG or WebP files. You can add more in later selections, up to 10 images total, each at most 15 MB and under 50 megapixels. Existing single-image works appear automatically as Image 1; no migration is needed.

Choose exactly one Gallery cover and one Featured image. They may be different, or the same image. Is Featured? Yes/No controls whether the work appears in the general Home featured section. That section uses only the chosen featured photo from each work. Home Urban Sketchbook uses the same featured photo when the work is curated there. The public Works grid uses only the cover. Removing a selected photo automatically selects the first remaining photo; a work must retain at least one image before saving.

On save, new images each receive a unique path and 360px/720px/1800px variants plus the retained original. Existing images are reused. Failed multi-image saves retain completed uploads for retry; uncertain Firestore responses reuse the document ID and uploads. Definitively rejected writes clean new objects where permitted; partially cleaned images are regenerated on retry. No original Storage objects are deleted when removing an image from a work. This preserves previous data for recovery; old-object cleanup remains manual.

## Public detail view

Opening a work selects its cover in one large photo viewer. Thumbnails and manual previous/next controls reveal every other photo in the same area. Only the selected display image is mounted; the other images use small thumbnails until selected. Keyboard Left/Right and Home/End navigate the viewer. The gallery grid and Home each display only their single selected thumbnail per work. No extra image downloads are triggered just because a work has multiple image URLs in its metadata.

The detail view presents populated Year, Collection, Medium, Style/Technique, Format, Dimensions, Location and Sketch date in a definition list, followed by Description, Story and an Instagram link when present. Blank, Uncategorized and Not specified facts are hidden. Dates use a readable day-month-year format. On mobile, the complete viewer and its compact thumbnail/navigation row sit above the artwork information. On desktop, a larger viewer sits beside a narrower information column. Full images fit at their natural aspect ratio without cropping. Theme variables apply to both editor and detail.

## Data model

myWorks adds images (an ordered array of image metadata with stable id), coverImageId and featuredImageId. Existing top-level imageLink/thumbLink/smallLink/dimensions/originalLink mirror the cover for compatibility. isFeatured remains a work-level boolean. Existing records without images continue through the single-image fallback.

The CLI metadata/image migration is unchanged and need not be rerun for this feature. Never rerun an older migration plan to update artwork that has since been edited; its conflict check will correctly skip those records.

## Verification

Run npm.cmd run test:ci, npm.cmd run typecheck, npm.cmd run test:migration and npm.cmd run build. npm.cmd run test:artwork-ui bundles the actual photo editor and detail components with local fixtures, then verifies cover/featured selection, multiple images, light/dark/mobile layout, populated facts, file selection and removal in Chromium. This preview is excluded from the application routes and makes no Firebase writes. screenshots and multi-image-ui-results.json are stored in docs. Authenticated live saves are covered with mocked Firebase calls; no test artwork records were created in the live project.
