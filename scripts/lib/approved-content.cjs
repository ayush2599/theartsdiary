const { fingerprint, same, patchMatches } = require("./artwork-migration.cjs");
const { inferArtworkTaxonomy, taxonomy } = require("./taxonomy.cjs");
const PROJECT = "theartsdiary-25cf4",
  APPROVAL = "approved-artwork-content-v1";
const TITLES = {
  1: "Stephen Hawking",
  2: "Hyperrealistic Eye",
  4: "Shah Rukh Khan — Miniature",
  5: "Sunil Chhetri",
  6: "The Purr-fect Pair",
  7: "Neon",
  8: "Chester Bennington",
  9: "Backpack — Inktober 2024",
  10: "The Beauty Within",
  11: "The Teeth — Inktober 2020",
  12: "Oops! I Ate the Art",
  13: "Kid Goku",
  14: "Priyal Gor",
  15: "The Witcher",
  17: "Black Spider-Man",
  18: "Armour — Inktober 2020",
  19: "Priyal Gor",
  20: "The Boy Who Lived",
  21: "Discover — Inktober 2024",
  22: "Sonu Nigam",
  23: "Moon — The Therapy",
  25: "Scarce",
  26: "Realistic Glass Cup",
  27: "Shrinkhala Khatiwada",
  28: "Shreya Ghoshal",
  30: "The Lady in a Saree",
  31: "Forever Love",
  32: "The Scarlet Witch",
};
const SIZES = { 6: "A4", 17: "A4", 20: "A5", 27: "A4", 31: "A5" };
const CATEGORIES = {
  13: "anime-manga",
  17: "comics-superheroes",
  18: "comics-superheroes",
  15: "film-book-characters",
  32: "comics-superheroes",
};
const IMAGE_KEYS = [
  "imageLink",
  "thumbLink",
  "smallLink",
  "originalLink",
  "imageWidth",
  "imageHeight",
  "storagePaths",
];
const PATCH_KEYS = new Set([
  "title",
  "description",
  "size",
  "year",
  "category",
  "categoryKey",
  "images",
  "coverImageId",
  "featuredImageId",
  "imageLink",
  "thumbLink",
  "smallLink",
  "originalLink",
  "imageWidth",
  "imageHeight",
  "storagePaths",
  "isFeatured",
  "isUrbanFeatured",
  "instagramLinks",
  "instaPostLink",
  "mergedWorkIds",
  "contentCleanupVersion",
  "contentCleanupId",
  "story",
  "location",
  "sketchDate",
]);
function plain(s) {
  return String(s || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?b>/gi, "")
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
function encode(value) {
  if (
    value &&
    typeof value.toJSON === "function" &&
    typeof value.seconds === "number" &&
    typeof value.nanoseconds === "number"
  )
    return {
      $firestoreType: "timestamp",
      seconds: value.seconds,
      nanoseconds: value.nanoseconds,
    };
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null)
      throw new Error("Unsupported field type in backup.");
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, encode(item)]),
    );
  }
  return value;
}
function decode(value, Timestamp) {
  if (Array.isArray(value)) return value.map((item) => decode(item, Timestamp));
  if (value && typeof value === "object") {
    if (value.$firestoreType === "timestamp")
      return new Timestamp(value.seconds, value.nanoseconds);
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        decode(item, Timestamp),
      ]),
    );
  }
  return value;
}
function hash(data) {
  return fingerprint(encode(data));
}
function formatSize(size) {
  const value = String(size || "").trim();
  const match = value.match(
    /^(\d+(?:\.\d+)?)\s*(cm|ft|in)?\s*[x×]\s*(\d+(?:\.\d+)?)\s*(cm|ft|in)$/i,
  );
  if (match && (!match[2] || match[2].toLowerCase() === match[4].toLowerCase()))
    return match[1] + " × " + match[3] + " " + match[4].toLowerCase();
  return value;
}
function description(proposal) {
  const n = proposal.number;
  let text = plain(proposal.proposedDescription)
    .replace(/^_+\s*$/gm, "")
    .replace(/\bBustro\b/g, "Brustro")
    .replace(/\bquitted\b/g, "abandoned")
    .replace(/\bspecially\b/g, "especially")
    .replace(
      /the techniques required is different/g,
      "the techniques required are different",
    )
    .replace(/\bmix media\b/gi, "mixed media")
    .replace(/\bTheeth\b/g, "Teeth");
  if (n === 12)
    text = text
      .replace(
        /prisma color pencils/gi,
        "Faber-Castell Polychromos coloured pencils",
      )
      .replace(
        /Faber Castell Polychromos color pencils/gi,
        "Faber-Castell Polychromos coloured pencils",
      );
  if ([6, 17, 20, 27, 31].includes(n))
    text = text
      .split("\n")
      .filter(
        (line) =>
          !/^\s*[^\p{L}\p{N}]*Dimensions?\s*:/iu.test(line) &&
          !/^\s*[^\p{L}\p{N}]*Size\s*:/iu.test(line),
      )
      .join("\n");
  const labels = {
    medium: "Materials",
    pencils: "Materials",
    paper: "Paper",
    tools: "Tools",
    time: "Time",
    "time taken": "Time",
    reference: "Reference",
    "original reference": "Reference",
    "original art by": "Original artwork",
    "inspired by": "Inspired by",
    "collaboration artwork with": "Collaboration",
    "artwork from": "Artwork date",
    "left half": "Left half",
    "right half": "Right half",
    surface: "Surface",
    materials: "Materials",
  };
  text = text
    .split("\n")
    .map((line) => {
      const candidate = line.replace(/^[^\p{L}\p{N}@'"]+/u, "");
      const match = candidate.match(/^([A-Za-z /-]+?)\s*:\s*(.*)$/);
      if (!match || !labels[match[1].trim().toLowerCase()])
        return line.trimEnd();
      let value = match[2].trim();
      const key = match[1].trim().toLowerCase();
      if (key === "paper")
        value = value
          .replace(/\bA5\s+/g, "")
          .replace(/\b180gms\b/gi, "180 gsm");
      if (["time", "time taken"].includes(key))
        value = value
          .replace(/\bhrs\b/gi, "hours")
          .replace(/\bhr\b/gi, "hour")
          .replace(/25 hours\s*\+\s*-/, "approximately 25 hours");
      return labels[key] + ": " + value.replace(/\.$/, "");
    })
    .join("\n");
  if ([22, 24].includes(n))
    text = text.replace(/^14 Feb,? 2019\s*$/m, "Presented on 14 February 2019");
  if ([16, 28].includes(n))
    text = text.replace(
      /^14 February,? 2020\s*$/m,
      "Presented on 14 February 2020",
    );
  text = text.replace(
    /Inktober'24\s*\|\s*Day (\d+)\s*-\s*(Backpack|Discover)/g,
    "Inktober 2024 · Day $1 · $2",
  );
  if (n === 31)
    text = text.replace(
      /Together shall we live[\s\S]*?as the petals fall\./,
      (poem) => poem.replace(/\n{2,}/g, "\n"),
    );
  text = text.replace(
    /((?:Materials|Paper|Tools|Time|Reference|Original artwork|Inspired by|Collaboration|Artwork date|Left half|Right half|Surface):[^\n]*)\n{2,}(?=(?:Materials|Paper|Tools|Time|Reference|Original artwork|Inspired by|Collaboration|Artwork date|Left half|Right half|Surface):)/g,
    "$1\n",
  );
  return text.replace(/\n{3,}/g, "\n\n").trim();
}
function photos(record) {
  const source =
    Array.isArray(record.images) && record.images.length
      ? record.images
      : [
          {
            ...Object.fromEntries(
              IMAGE_KEYS.filter((key) => record[key] !== undefined).map(
                (key) => [key, record[key]],
              ),
            ),
            id: "legacy",
          },
        ];
  if (source.some((image) => !image.imageLink))
    throw new Error("An image is missing for " + record.id);
  return source.map((image, index) => ({
    id: record.id + ":" + (image.id || index),
    ...Object.fromEntries(
      IMAGE_KEYS.filter((key) => image[key] !== undefined).map((key) => [
        key,
        image[key],
      ]),
    ),
  }));
}
function imageId(record, purpose) {
  const list = photos(record),
    id =
      purpose === "featured"
        ? record.featuredImageId || record.coverImageId
        : record.coverImageId;
  return (
    list.find((image) => image.id === record.id + ":" + id)?.id || list[0].id
  );
}
function catalog(records) {
  const categories = new Set(),
    mediums = new Set(),
    years = new Set();
  let ready = true;
  for (const data of records) {
    const fields = inferArtworkTaxonomy(data).fields;
    categories.add(fields.categoryKey);
    fields.mediums.forEach((id) => mediums.add(id));
    if (Number.isInteger(data.year) && data.year >= 1000) years.add(data.year);
    else ready = false;
    if (
      data.taxonomyVersion !== taxonomy.version ||
      data.categoryKey !== fields.categoryKey
    )
      ready = false;
  }
  return {
    categories: [...categories].sort(),
    mediums: [...mediums].sort(),
    years: [...years].sort((a, b) => b - a),
    ready,
    taxonomyVersion: taxonomy.version,
    updatedAt: new Date().toISOString(),
  };
}
function buildPlan(records, audit, projectId) {
  if (projectId !== PROJECT) throw new Error("Unexpected Firebase project.");
  if (audit.proposals.length !== 33 || audit.mergeGroups.length !== 5)
    throw new Error("The approved review has changed.");
  const byId = new Map(records.map((record) => [record.id, record]));
  if (byId.size !== records.length) throw new Error("Duplicate document IDs.");
  const numbered = new Map(audit.proposals.map((p) => [p.number, p]));
  const retired = new Set(
      audit.mergeGroups.flatMap((group) =>
        group.sourceIds.filter((id) => id !== group.keepId),
      ),
    ),
    operations = [];
  for (const proposal of audit.proposals) {
    const record = byId.get(proposal.id);
    if (!record)
      throw new Error(
        "Approved source is missing: " +
          proposal.id +
          ". If already applied, reuse the original apply plan.",
      );
    if (plain(record.description) !== plain(proposal.currentDescription))
      throw new Error("Description changed after review: " + proposal.id);
    const { id, ...data } = record;
    const operation = {
      id,
      before: encode(data),
      beforeHash: hash(data),
      retire: retired.has(id),
    };
    if (!operation.retire) {
      const title = TITLES[proposal.number];
      if (!title) throw new Error("Approved title missing.");
      const patch = {
        title,
        description: description(proposal),
        size: SIZES[proposal.number] || formatSize(data.size),
        contentCleanupVersion: 1,
        contentCleanupId: APPROVAL,
      };
      if (CATEGORIES[proposal.number]) {
        const category = taxonomy.categories.find(
          (option) => option.id === CATEGORIES[proposal.number],
        );
        patch.categoryKey = category.id;
        patch.category = category.label;
      }
      const group = audit.mergeGroups.find((group) => group.keepId === id);
      if (group) {
        const sources = group.sourceIds.map((sourceId) => byId.get(sourceId));
        if (sources.some((source) => !source))
          throw new Error("A merge source is missing.");
        const images = sources.flatMap(photos);
        if (images.length > 10)
          throw new Error("Merge exceeds the current ten-image limit.");
        const coverSource = byId.get(group.proposedCoverSourceId),
          featuredSource = byId.get(group.proposedFeaturedSourceId);
        const coverImageId = imageId(coverSource, "cover"),
          featuredImageId = imageId(featuredSource, "featured"),
          cover = images.find((image) => image.id === coverImageId);
        const links = [
          ...new Set(
            sources
              .flatMap((source) => [
                source.instaPostLink,
                ...(source.instagramLinks || []),
              ])
              .filter(Boolean),
          ),
        ];
        Object.assign(patch, {
          images,
          coverImageId,
          featuredImageId,
          imageLink: cover.imageLink,
          thumbLink: cover.thumbLink || "",
          smallLink: cover.smallLink || "",
          originalLink: cover.originalLink || cover.imageLink,
          storagePaths: [
            ...new Set(
              sources.flatMap((source) => [
                ...(source.storagePaths || []),
                ...photos(source).flatMap((image) => image.storagePaths || []),
              ]),
            ),
          ],
          isFeatured: sources.some((source) => !!source.isFeatured),
          isUrbanFeatured: sources.some((source) => !!source.isUrbanFeatured),
          mergedWorkIds: [
            ...new Set([
              ...(data.mergedWorkIds || []),
              ...group.sourceIds.filter((sourceId) => sourceId !== id),
            ]),
          ],
          instagramLinks: links,
          instaPostLink: data.instaPostLink || links[0] || "",
        });
        for (const key of ["imageWidth", "imageHeight"])
          if (cover[key] !== undefined) patch[key] = cover[key];
        for (const key of ["story", "location", "sketchDate"]) {
          const values = [
            ...new Set(sources.map((source) => source[key]).filter(Boolean)),
          ];
          if (values.length > 1)
            throw new Error("Conflicting " + key + " in merge " + group.key);
          if (values.length && !data[key]) patch[key] = values[0];
        }
        if (group.key === "M5") patch.year = 2018;
      }
      operation.patch = patch;
      operation.afterHash = fingerprint({ ...operation.before, ...patch });
    }
    operations.push(operation);
  }
  const plan = {
    version: 1,
    approval: APPROVAL,
    projectId,
    createdAt: new Date().toISOString(),
    operations,
    summary: {
      reviewed: 33,
      updated: operations.filter((item) => !item.retire).length,
      retired: retired.size,
      unrelatedWorks: records.length - 33,
      worksAfter: records.length - retired.size,
      imagesBefore: records.reduce(
        (sum, record) => sum + photos(record).length,
        0,
      ),
    },
  };
  const after = records
    .filter((record) => !retired.has(record.id))
    .map((record) => ({
      ...record,
      ...operations.find((item) => item.id === record.id)?.patch,
    }));
  plan.summary.imagesAfter = after.reduce(
    (sum, record) => sum + photos(record).length,
    0,
  );
  if (plan.summary.imagesBefore !== plan.summary.imagesAfter)
    throw new Error("Image count would change.");
  validatePlan(plan, projectId);
  return plan;
}
function validatePlan(plan, projectId) {
  if (
    projectId !== PROJECT ||
    plan.projectId !== projectId ||
    plan.version !== 1 ||
    plan.approval !== APPROVAL ||
    !Array.isArray(plan.operations) ||
    plan.operations.length !== 33
  )
    throw new Error("Invalid project or unapproved content plan.");
  const ids = new Set();
  let retired = 0;
  for (const item of plan.operations) {
    if (!item.id || item.id.includes("/") || ids.has(item.id))
      throw new Error("Invalid document ID.");
    ids.add(item.id);
    if (fingerprint(item.before) !== item.beforeHash)
      throw new Error("Backup integrity failure: " + item.id);
    if (item.retire) {
      retired++;
      continue;
    }
    if (
      !item.patch?.title ||
      !item.patch.description ||
      Object.keys(item.patch).some((key) => !PATCH_KEYS.has(key))
    )
      throw new Error("Invalid content patch.");
    if (item.afterHash !== fingerprint({ ...item.before, ...item.patch }))
      throw new Error("Patch integrity failure: " + item.id);
    if (item.patch.images) {
      const images = item.patch.images;
      if (
        images.length > 10 ||
        new Set(images.map((image) => image.id)).size !== images.length ||
        !images.some((image) => image.id === item.patch.coverImageId) ||
        !images.some((image) => image.id === item.patch.featuredImageId)
      )
        throw new Error("Invalid image selection.");
    }
  }
  if (retired !== 5)
    throw new Error("Exactly five approved source posts must retire.");
}
async function transact(db, plan, api, rollback = false) {
  validatePlan(plan, plan.projectId);
  return api.runTransaction(db, async (transaction) => {
    const rows = [];
    for (const item of plan.operations) {
      const reference = api.doc(db, "myWorks", item.id),
        snapshot = await transaction.get(reference);
      rows.push({
        item,
        reference,
        exists: snapshot.exists(),
        data: snapshot.exists() ? snapshot.data() : undefined,
      });
    }
    const isBefore = (row) =>
      row.exists && hash(row.data) === row.item.beforeHash;
    const isAfter = (row) =>
      row.item.retire
        ? !row.exists
        : row.exists && hash(row.data) === row.item.afterHash;
    if (rows.every(rollback ? isBefore : isAfter))
      return {
        status: rollback ? "already-rolled-back" : "already-applied",
        ...plan.summary,
      };
    const conflicts = rows.filter(
      (row) => !(rollback ? isAfter : isBefore)(row),
    );
    if (conflicts.length)
      throw new Error(
        "Conflict; no records changed: " +
          conflicts.map((row) => row.item.id).join(", "),
      );
    // Every read precedes all writes. The whole 28-update/5-retirement change is atomic.
    for (const row of rows) {
      if (rollback)
        transaction.set(row.reference, decode(row.item.before, api.Timestamp));
      else if (row.item.retire) transaction.delete(row.reference);
      else transaction.update(row.reference, row.item.patch);
    }
    transaction.set(
      api.doc(db, "gallery", "catalog"),
      { ready: false, taxonomyVersion: taxonomy.version },
      { merge: true },
    );
    return { status: rollback ? "rolled-back" : "applied", ...plan.summary };
  });
}
function verify(records, plan, rollback = false) {
  const byId = new Map(records.map((record) => [record.id, record]));
  const failures = [];
  for (const item of plan.operations) {
    const record = byId.get(item.id);
    if (!rollback && item.retire) {
      if (record) failures.push(item.id + ": not retired");
      continue;
    }
    if (!record) {
      failures.push(item.id + ": missing");
      continue;
    }
    const { id, ...data } = record;
    const expected = rollback ? item.beforeHash : item.afterHash;
    if (hash(data) !== expected)
      failures.push(item.id + ": differs from expected state");
  }
  return {
    ok: failures.length === 0,
    works: records.length,
    expectedWorks: rollback
      ? plan.summary.worksAfter + 5
      : plan.summary.worksAfter,
    failures,
  };
}
module.exports = {
  PROJECT,
  APPROVAL,
  TITLES,
  SIZES,
  CATEGORIES,
  plain,
  encode,
  decode,
  hash,
  formatSize,
  description,
  photos,
  imageId,
  catalog,
  buildPlan,
  validatePlan,
  transact,
  verify,
  same,
  patchMatches,
};
