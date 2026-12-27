const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { Timestamp } = require("firebase/firestore");
const content = require("../lib/approved-content.cjs"),
  audit = require("../../docs/ARTWORK-CONTENT-REVIEW.json"),
  source = require("./fixtures/approved-content-source.json");
const copy = (value) => structuredClone(value),
  records = () => copy(source),
  plan = () => content.buildPlan(records(), audit, content.PROJECT),
  id = (n) => audit.proposals.find((p) => p.number === n).id;
function fakeDatabase(input = records()) {
  const store = new Map(
    input.map(({ id, ...data }) => ["myWorks/" + id, data]),
  );
  let writes = 0;
  const api = {
    Timestamp,
    doc: (_db, name, id) => name + "/" + id,
    runTransaction: async (_db, callback) => {
      let writing = false,
        reads = 0;
      const staged = [];
      const transaction = {
        get: async (key) => {
          assert.equal(writing, false, "all reads must precede writes");
          reads++;
          return {
            exists: () => store.has(key),
            data: () => copy(store.get(key)),
          };
        },
        update: (key, data) => {
          writing = true;
          assert.equal(reads, 33);
          staged.push(["update", key, data]);
        },
        delete: (key) => {
          writing = true;
          assert.equal(reads, 33);
          staged.push(["delete", key]);
        },
        set: (key, data, options) => {
          writing = true;
          assert.equal(reads, 33);
          staged.push([options?.merge ? "update" : "set", key, data]);
        },
      };
      const result = await callback(transaction);
      for (const [type, key, value] of staged) {
        writes++;
        if (type === "delete") store.delete(key);
        else
          store.set(
            key,
            type === "update"
              ? { ...store.get(key), ...copy(value) }
              : copy(value),
          );
      }
      return result;
    },
  };
  return {
    store,
    api,
    writes: () => writes,
    records: () =>
      [...store]
        .filter(([key]) => key.startsWith("myWorks/"))
        .map(([key, data]) => ({ id: key.split("/")[1], ...copy(data) })),
  };
}
test("prepared update keeps 28 works, retires five approved posts, and preserves all 33 images", () => {
  const p = plan();
  assert.equal(p.summary.updated, 28);
  assert.equal(p.summary.retired, 5);
  assert.equal(p.summary.imagesBefore, 33);
  assert.equal(p.summary.imagesAfter, 33);
  assert.deepEqual(
    p.operations
      .filter((op) => op.retire)
      .map((op) => op.id)
      .sort(),
    audit.mergeGroups
      .flatMap((g) => g.sourceIds.filter((id) => id !== g.keepId))
      .sort(),
  );
});
test("all user-confirmed sizes, brand, year, and categories are applied", () => {
  const p = plan(),
    patch = (n) => p.operations.find((op) => op.id === id(n)).patch;
  for (const [n, size] of [
    [6, "A4"],
    [17, "A4"],
    [20, "A5"],
    [27, "A4"],
    [31, "A5"],
  ])
    assert.equal(patch(n).size, size);
  assert.equal(patch(25).year, 2018);
  assert.match(patch(12).description, /Faber-Castell Polychromos/);
  assert.doesNotMatch(patch(12).description, /prisma/i);
  assert.doesNotMatch(patch(6).description, /A5|21 x 13\.5/);
  assert.doesNotMatch(patch(31).description, /21 x 13\.5|Dimensions\s*:/);
  for (const [n, category] of [
    [13, "anime-manga"],
    [17, "comics-superheroes"],
    [18, "comics-superheroes"],
    [15, "film-book-characters"],
    [32, "comics-superheroes"],
  ])
    assert.equal(patch(n).categoryKey, category);
});
test("dates stay presentation context and do not overwrite sketch dates", () => {
  const p = plan();
  for (const [n, date] of [
    [22, "14 February 2019"],
    [28, "14 February 2020"],
  ]) {
    const patch = p.operations.find((op) => op.id === id(n)).patch;
    assert.ok(patch.description.includes("Presented on " + date));
    assert.equal(patch.sketchDate, undefined);
  }
});
test("Priyal Gor works remain distinct with their original year and dimensions", () => {
  const p = plan();
  for (const n of [14, 19, 30])
    assert.equal(p.operations.find((op) => op.id === id(n)).retire, false);
  assert.notEqual(id(14), id(19));
  assert.equal(p.operations.find((op) => op.id === id(14)).patch.size, "A3");
  assert.equal(p.operations.find((op) => op.id === id(19)).patch.size, "A5");
});
test("canonical descriptions retain poem, process facts, materials and source credits", () => {
  const p = plan(),
    text = (n) => p.operations.find((op) => op.id === id(n)).patch.description;
  for (const [n, phrase] of [
    [2, "Camel Charcoal stick"],
    [2, "5+ hours"],
    [6, "Mars Lumograph"],
    [6, "approximately 25 hours"],
    [10, "Silvio Giannini"],
    [10, "110+ hours"],
    [12, "20+ hours"],
    [13, "Salvador"],
    [25, "@arinze"],
    [25, "@thefineartsclubvit"],
    [31, "Together shall we live\nwalking hand in hand"],
    [31, "70+ hours"],
    [31, "@romiegraphy"],
    [31, "@creativehandsartmaterials"],
    [32, "Adobe Photoshop using mouse"],
    [32, "40 hours"],
  ])
    assert.ok(text(n).includes(phrase), n + ": " + phrase);
});
test("titles use correct spelling, trimmed text and consistent separators", () => {
  const p = plan(),
    titles = p.operations
      .filter((op) => !op.retire)
      .map((op) => op.patch.title);
  assert.ok(titles.includes("Stephen Hawking"));
  assert.ok(titles.includes("The Scarlet Witch"));
  assert.ok(titles.includes("Shah Rukh Khan — Miniature"));
  assert.ok(titles.includes("Backpack — Inktober 2024"));
  for (const title of titles) {
    assert.equal(title, title.trim());
    assert.doesNotMatch(title, / - |Hawkings|Scarlett| - Portrait|Collab with/);
  }
  assert.equal(
    p.operations.find((op) => op.id === id(2)).before.mediums[0],
    "charcoal",
  );
});
test("merges retain existing Home featured photos and all source images/links/paths", () => {
  const p = plan();
  for (const group of audit.mergeGroups) {
    const op = p.operations.find((item) => item.id === group.keepId),
      sourceImage = source.find(
        (record) => record.id === group.proposedFeaturedSourceId,
      );
    assert.equal(op.patch.images.length, 2);
    const featured = op.patch.images.find(
      (image) => image.id === op.patch.featuredImageId,
    );
    assert.equal(
      featured.imageLink,
      sourceImage.images?.[0]?.imageLink || sourceImage.imageLink,
    );
    for (const sourceId of group.sourceIds) {
      const record = source.find((record) => record.id === sourceId);
      if (record.instaPostLink)
        assert.ok(op.patch.instagramLinks.includes(record.instaPostLink));
      for (const storedPath of record.storagePaths || [])
        assert.ok(op.patch.storagePaths.includes(storedPath));
    }
    if (["M3", "M4"].includes(group.key))
      assert.equal(op.patch.isFeatured, true);
  }
});
test("edited descriptions after review block preparation rather than overwrite new facts", () => {
  const data = records();
  data[0].description += " A new fact.";
  assert.throws(
    () => content.buildPlan(data, audit, content.PROJECT),
    /Description changed after review/,
  );
});
test("unrelated newly added works are excluded from content changes", () => {
  const extra = { ...records()[0], id: "new-work", title: "A later work" };
  const p = content.buildPlan([...records(), extra], audit, content.PROJECT);
  assert.equal(
    p.operations.some((op) => op.id === "new-work"),
    false,
  );
  assert.equal(p.summary.worksAfter, 29);
});
test("invalid project, backup or patch fails validation", () => {
  assert.throws(() => content.buildPlan(records(), audit, "wrong-project"));
  let p = plan();
  p.operations[0].before.title = "tampered";
  assert.throws(() => content.validatePlan(p, content.PROJECT), /integrity/);
  p = plan();
  p.operations[0].patch.description = "tampered";
  assert.throws(() => content.validatePlan(p, content.PROJECT), /integrity/);
});
test("transaction applies all updates/deletions atomically, and verification passes", async () => {
  const db = fakeDatabase(),
    p = plan();
  const result = await content.transact({}, p, db.api);
  assert.equal(result.status, "applied");
  assert.equal(db.records().length, 28);
  assert.equal(db.writes(), 34);
  assert.equal(content.verify(db.records(), p).ok, true);
  assert.equal(db.store.get("gallery/catalog").ready, false);
});
test("repeating the apply command reuses the committed result without new writes", async () => {
  const db = fakeDatabase(),
    p = plan();
  await content.transact({}, p, db.api);
  const writes = db.writes();
  const result = await content.transact({}, p, db.api);
  assert.equal(result.status, "already-applied");
  assert.equal(db.writes(), writes);
});
test("concurrent metadata edits abort the entire batch, including retirements", async () => {
  const db = fakeDatabase(),
    p = plan();
  db.store.get("myWorks/" + id(19)).story = "A newer story";
  await assert.rejects(
    content.transact({}, p, db.api),
    /Conflict; no records changed/,
  );
  assert.equal(db.records().length, 33);
  assert.equal(db.writes(), 0);
});
test("rollback restores every original record and field, and can be repeated safely", async () => {
  const db = fakeDatabase(),
    p = plan();
  await content.transact({}, p, db.api);
  await content.transact({}, p, db.api, true);
  assert.equal(db.records().length, 33);
  assert.equal(content.verify(db.records(), p, true).ok, true);
  const writes = db.writes();
  assert.equal(
    (await content.transact({}, p, db.api, true)).status,
    "already-rolled-back",
  );
  assert.equal(db.writes(), writes);
});
test("rollback refuses to wipe even a newly added field after the update", async () => {
  const db = fakeDatabase(),
    p = plan();
  await content.transact({}, p, db.api);
  db.store.get("myWorks/" + id(1)).aNewField = "keep this";
  await assert.rejects(content.transact({}, p, db.api, true), /Conflict/);
  assert.equal(db.records().length, 28);
});
test("timestamp backup values round trip without changing Firestore types", () => {
  const timestamp = new Timestamp(1700000000, 123000000);
  const input = { createdAt: timestamp, nested: [timestamp] },
    encoded = content.encode(input),
    restored = content.decode(encoded, Timestamp);
  assert.ok(restored.createdAt instanceof Timestamp);
  assert.equal(restored.createdAt.isEqual(timestamp), true);
  assert.equal(content.hash(restored), content.hash(input));
});
test("catalog rebuilt from resulting works remains ready and includes approved categories", async () => {
  const db = fakeDatabase(),
    p = plan();
  await content.transact({}, p, db.api);
  const catalog = content.catalog(db.records());
  assert.equal(catalog.ready, true);
  assert.ok(catalog.categories.includes("anime-manga"));
  assert.ok(catalog.categories.includes("comics-superheroes"));
});
test("existing hidden local-login helper is available to the new command", () => {
  const migration = require("../migrate-artworks.cjs");
  assert.equal(typeof migration.ask, "function");
  assert.equal(typeof migration.login, "function");
});
