const { test } = require("node:test");
const assert = require("node:assert/strict");
const sharp = require("sharp");
const m = require("../lib/artwork-migration.cjs");
const {
  inferArtworkTaxonomy: infer,
  validateArtworkTaxonomy: validate,
  taxonomy,
} = require("../lib/taxonomy.cjs");
const cases = [
  ["Charcoal", ["charcoal"], "unspecified", "unspecified"],
  ["Graphite, Miniature", ["graphite"], "unspecified", "miniature"],
  ["Graphite", ["graphite"], "unspecified", "unspecified"],
  ["Digital Art", ["digital"], "unspecified", "unspecified"],
  ["Ball Pen", ["ballpoint-pen"], "unspecified", "unspecified"],
  ["Color Pencils", ["coloured-pencils"], "unspecified", "unspecified"],
  ["Graphite, Negative", ["graphite"], "negative-art", "unspecified"],
  ["Ink", ["pen-and-ink"], "unspecified", "unspecified"],
  ["Hyper-Realistic Graphite", ["graphite"], "hyperrealism", "unspecified"],
  [
    "Graphite, Digital Art",
    ["graphite", "digital"],
    "unspecified",
    "unspecified",
  ],
];
for (const [category, mediums, style, format] of cases)
  test("maps existing label: " + category, () => {
    const { fields } = infer({ category });
    assert.deepEqual(fields.mediums, mediums);
    assert.equal(fields.style, style);
    assert.equal(fields.format, format);
    assert.equal(fields.categoryKey, "uncategorized");
    assert.equal(fields.legacyCategory, category);
    assert.deepEqual(infer(fields).fields, fields);
  });
test("all defined dropdown values validate and no group has duplicate IDs", () => {
  for (const group of ["categories", "mediums", "styles", "formats"])
    assert.equal(
      new Set(taxonomy[group].map((o) => o.id)).size,
      taxonomy[group].length,
    );
  for (const category of taxonomy.categories)
    for (const medium of taxonomy.mediums)
      for (const style of taxonomy.styles)
        for (const format of taxonomy.formats)
          validate({
            categoryKey: category.id,
            mediums: [medium.id],
            style: style.id,
            format: format.id,
          });
});
test("rejects invented options and ambiguous unspecified combination", () => {
  const base = {
    categoryKey: "portraits",
    mediums: ["graphite"],
    style: "realism",
    format: "standard",
  };
  for (const [key, value] of [
    ["categoryKey", "new category"],
    ["mediums", ["new material"]],
    ["mediums", ["graphite", "unspecified"]],
    ["style", "new style"],
    ["format", "new format"],
  ])
    assert.throws(() => validate({ ...base, [key]: value }));
});
test("preserves explicit collections and unusual original labels", () => {
  assert.equal(
    infer({ category: "Urban Sketching" }).fields.categoryKey,
    "urban-sketches",
  );
  assert.equal(
    infer({ category: "Mixed Media" }).fields.mediums[0],
    "mixed-media",
  );
  assert.equal(
    infer({ category: "Oil Pastels" }).fields.mediums[0],
    "oil-pastels",
  );
  assert.equal(infer({ category: "unknown" }).fields.legacyCategory, "unknown");
});
test("plan retains original, converts year, detects edits and validates project", () => {
  const before = {
    title: "Original",
    category: "Graphite",
    year: "2024",
    imageLink: "original",
    story: "Keep me",
  };
  const item = m.planArtwork("abc", before);
  assert.equal(item.before, before);
  assert.equal(item.patch.year, 2024);
  assert.equal(item.sourceImage, "original");
  assert.equal(item.needsImages, true);
  assert.equal(item.patch.story, undefined);
  const plan = { version: 1, projectId: "test", items: [item] };
  m.validatePlan(plan, "test");
  assert.throws(() => m.validatePlan(plan, "other"));
  assert.throws(() => m.validatePlan({ ...plan, items: [item, item] }, "test"));
  assert.notEqual(
    m.fingerprint({ ...before, title: "Edited" }),
    item.beforeHash,
  );
  assert.equal(
    m.planArtwork("abc", { ...before, year: "invalid" }).blocked,
    true,
  );
  assert.equal(
    m.planArtwork("abc", { ...before, thumbLink: "t", smallLink: "s" })
      .needsImages,
    false,
  );
});
test("rollback restores original values and removes only newly introduced fields", () => {
  const item = m.planArtwork("abc", {
    category: "Graphite",
    year: "2024",
    imageLink: "original",
  });
  const remove = Symbol("delete");
  const patch = m.rollbackPatch(
    item,
    { ...item.patch, thumbLink: "thumb", imageLink: "display" },
    () => remove,
  );
  assert.equal(patch.category, "Graphite");
  assert.equal(patch.year, "2024");
  assert.equal(patch.thumbLink, remove);
  assert.equal(patch.imageLink, "original");
  assert.equal(
    m.patchMatches({ ...item.before, ...item.patch }, item.patch),
    true,
  );
  assert.equal(
    m.patchMatches(
      { ...item.before, ...item.patch, category: "Edited" },
      item.patch,
    ),
    false,
  );
});
test("limits image downloads to configured Firebase bucket and prepared paths to plan folder", () => {
  assert.equal(
    m.sourceAllowed(
      "https://firebasestorage.googleapis.com/v0/b/test.appspot.com/o/image?alt=media",
      "test.appspot.com",
    ),
    true,
  );
  for (const url of [
    "http://storage.googleapis.com/test.appspot.com/image",
    "https://example.com/image",
    "https://storage.googleapis.com/other/image",
  ])
    assert.equal(m.sourceAllowed(url, "test.appspot.com"), false);
  assert.throws(() => m.resolvePrepared(process.cwd(), "../outside.webp"));
});
test("generates real WebP variants at 360,720,1800 without enlarging originals", async () => {
  const original = await sharp({
    create: { width: 2400, height: 1200, channels: 3, background: "#b7a693" },
  })
    .jpeg()
    .toBuffer();
  const variants = await m.makeVariants(original);
  for (const [name, width] of [
    ["small", 360],
    ["thumb", 720],
    ["display", 1800],
  ]) {
    assert.equal(variants[name].width, width);
    assert.equal(variants[name].height, width / 2);
    assert.equal(
      (await sharp(variants[name].buffer).metadata()).format,
      "webp",
    );
  }
  const tiny = await sharp({
    create: { width: 100, height: 50, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  assert.equal((await m.makeVariants(tiny)).display.width, 100);
});

test('checkpoint replacement retries transient locks without truncating the previous backup',()=>{const fs=require('node:fs'),os=require('node:os'),path=require('node:path');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'artwork-checkpoint-')),file=path.join(dir,'checkpoint.json'),rename=fs.renameSync;fs.writeFileSync(file,JSON.stringify({before:true}));let attempts=0;try{fs.renameSync=(source,destination)=>{assert.deepEqual(JSON.parse(fs.readFileSync(destination)),{before:true});if(attempts++<2)throw Object.assign(new Error('locked'),{code:attempts===1?'EPERM':'EBUSY'});return rename(source,destination);};m.json(file,{after:true});assert.equal(attempts,3);assert.deepEqual(JSON.parse(fs.readFileSync(file)),{after:true});assert.deepEqual(fs.readdirSync(dir),['checkpoint.json']);}finally{fs.renameSync=rename;for(const name of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,name));fs.rmdirSync(dir);}});
test('permanent checkpoint write failure preserves existing checkpoint',()=>{const fs=require('node:fs'),os=require('node:os'),path=require('node:path');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'artwork-checkpoint-')),file=path.join(dir,'checkpoint.json'),rename=fs.renameSync;fs.writeFileSync(file,JSON.stringify({before:true}));try{fs.renameSync=()=>{throw Object.assign(new Error('disk failure'),{code:'EIO'});};assert.throws(()=>m.json(file,{after:true}),/disk failure/);assert.deepEqual(JSON.parse(fs.readFileSync(file)),{before:true});assert.deepEqual(fs.readdirSync(dir),['checkpoint.json']);}finally{fs.renameSync=rename;for(const name of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,name));fs.rmdirSync(dir);}});
