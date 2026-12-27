# Artwork fields and dropdown options

Admin Add Work and Edit Work share `src/config/artwork-taxonomy.json`. The public Works filters and migration use the same IDs and labels. Medium supports multiple selections. These are supported choices, with Other and Not specified for exceptions; titles, descriptions, dimensions, locations and stories remain free text.

## Category / Collection (19)

- Urban Sketches (`urban-sketches`)
- Portraits (`portraits`)
- Landscapes (`landscapes`)
- Architecture & Cityscapes (`architecture`)
- Nature & Wildlife (`nature-wildlife`)
- Still Life (`still-life`)
- Abstract (`abstract`)
- Fan Art (`fan-art`)
- Digital Illustrations (`digital-illustrations`)
- Studies (`studies`)
- Murals (`murals`)
- Comic & Superhero Art (`comics-superheroes`)
- Film & Book Characters (`film-book-characters`)
- Anime & Manga (`anime-manga`)
- Cartoons & Animation (`cartoons-animation`)
- Original Characters (`original-characters`)
- Hand-drawn Illustrations (`hand-drawn-illustrations`)
- Other (`other`)
- Uncategorized (`uncategorized`)

## Medium / Materials (16)

- Graphite (`graphite`)
- Charcoal (`charcoal`)
- Coloured Pencils (`coloured-pencils`)
- Watercolour (`watercolour`)
- Gouache (`gouache`)
- Acrylic (`acrylic`)
- Oil Paint (`oil`)
- Pen & Ink (`pen-and-ink`)
- Ballpoint Pen (`ballpoint-pen`)
- Markers (`markers`)
- Soft Pastels (`soft-pastels`)
- Oil Pastels (`oil-pastels`)
- Digital (`digital`)
- Mixed Media (`mixed-media`)
- Other (`other`)
- Not specified (`unspecified`)

## Style / Technique (13)

- Realism (`realism`)
- Hyperrealism (`hyperrealism`)
- Photorealism (`photorealism`)
- Loose Sketch (`loose-sketch`)
- Line Art (`line-art`)
- Illustrative (`illustrative`)
- Stylized (`stylized`)
- Impressionism (`impressionism`)
- Expressionism (`expressionism`)
- Abstract (`abstract`)
- Negative Art (`negative-art`)
- Other (`other`)
- Not specified (`unspecified`)

## Format (9)

- Standard (`standard`)
- Miniature (`miniature`)
- Sketchbook Page (`sketchbook-page`)
- Large Scale (`large-scale`)
- Mural (`mural`)
- Diptych (`diptych`)
- Triptych (`triptych`)
- Other (`other`)
- Not specified (`unspecified`)

## Editing the lists

Add a stable unique ID, display label and aliases to the shared JSON. Keep existing IDs stable because Firestore stores them. Run `npm run test:migration`, `npm run test:ci` and `npm run typecheck`. Rebuild the gallery catalog after bulk metadata changes. Year is a dropdown from next year back to 1900, preserving an existing older value when editing.

Category describes the subject or collection. Medium describes the materials. Style describes the visual technique. Format describes the physical presentation. For example, Graphite, Miniature becomes medium Graphite and format Miniature; Hyper-Realistic Graphite becomes medium Graphite and style Hyperrealism.

For legacy records, unknown subjects stay Uncategorized and unspecified style/format stay Not specified. The original category is retained in legacyCategory. Existing material labels are mapped at read time until migration, including old category=graphite URLs.

## Character and illustration examples

- Batman or another comic superhero: Comic & Superhero Art.
- Harry Potter or another film/book character: Film & Book Characters.
- Anime or manga characters: Anime & Manga.
- Your own character designs: Original Characters.
- Handmade illustration on paper: Hand-drawn Illustrations; choose the actual materials separately.

Fan Art remains available for pieces that span several of these subjects. These are collection choices, independent of material or drawing style.
