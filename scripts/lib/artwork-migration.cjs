const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const {
  inferArtworkTaxonomy,
  validateArtworkTaxonomy,
  taxonomy,
} = require("./taxonomy.cjs");
const IMAGE_KEYS = [
  "imageLink",
  "thumbLink",
  "smallLink",
  "originalLink",
  "imageWidth",
  "imageHeight",
  "storagePaths",
  "legacyImageLink",
  "imageVariantVersion",
];
const TAXONOMY_KEYS = [
  "category",
  "categoryKey",
  "mediums",
  "medium",
  "style",
  "format",
  "taxonomyVersion",
  "legacyCategory",
  "year",
];
function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    const raw = typeof value.toJSON === "function" ? value.toJSON() : value;
    return Object.fromEntries(
      Object.keys(raw)
        .sort()
        .map((key) => [key, stable(raw[key])]),
    );
  }
  return value;
}
function fingerprint(value) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(stable(value)))
    .digest("hex");
}
function same(a, b) {
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b));
}
function patchMatches(data, patch) {
  return Object.keys(patch).every((key) => same(data[key], patch[key]));
}
function planArtwork(id, data, includeImages = true) {
  if (!id || id.includes("/")) throw new Error("Invalid artwork document ID.");
  const inferred = inferArtworkTaxonomy(data),
    year = Number(data.year),
    notes = [...inferred.notes];
  const patch = { ...inferred.fields };
  if (
    Number.isInteger(year) &&
    year >= 1000 &&
    year <= new Date().getFullYear() + 1
  )
    patch.year = year;
  else
    notes.push("Invalid year: metadata migration for this record is blocked.");
  const needsImages = includeImages && (!data.smallLink || !data.thumbLink);
  return {
    id,
    title: data.title || id,
    before: data,
    beforeHash: fingerprint(data),
    patch,
    notes,
    blocked: !Object.hasOwn(patch, "year"),
    needsImages,
    sourceImage:
      data.originalLink || data.legacyImageLink || data.imageLink || "",
    uploadPrefix: "images/" + id + "/migration-" + crypto.randomUUID(),
  };
}
function validatePlan(plan, projectId) {
  if (
    plan.version !== 1 ||
    plan.projectId !== projectId ||
    !Array.isArray(plan.items)
  )
    throw new Error("The plan belongs to a different project or is invalid.");
  const seen = new Set();
  for (const item of plan.items) {
    if (!item.id || item.id.includes("/") || seen.has(item.id))
      throw new Error("Invalid or duplicate artwork ID.");
    seen.add(item.id);
    validateArtworkTaxonomy(item.patch);
    if (
      !item.blocked &&
      (!Number.isInteger(item.patch.year) ||
        item.patch.year < 1000 ||
        item.patch.year > new Date().getFullYear() + 1)
    )
      throw new Error("Invalid planned year.");
    if (fingerprint(item.before) !== item.beforeHash)
      throw new Error("Backup was changed for " + item.id);
    if (
      !item.uploadPrefix.startsWith("images/" + item.id + "/migration-") ||
      item.uploadPrefix.includes("..")
    )
      throw new Error("Invalid upload prefix.");
    if (Object.keys(item.patch).some((key) => !TAXONOMY_KEYS.includes(key)))
      throw new Error("Unexpected migration field.");
  }
}
function sourceAllowed(url, bucket) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") return false;
  if (parsed.hostname === "firebasestorage.googleapis.com")
    return (
      decodeURIComponent(
        parsed.pathname.split("/b/")[1]?.split("/")[0] || "",
      ) === bucket
    );
  if (parsed.hostname === "storage.googleapis.com")
    return decodeURIComponent(parsed.pathname.split("/")[1] || "") === bucket;
  return false;
}
async function downloadSource(url, bucket) {
  if (!sourceAllowed(url, bucket))
    throw new Error("Image source is outside the configured Firebase bucket.");
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok)
    throw new Error("Image download failed (" + response.status + ").");
  const parts = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 40 * 1024 * 1024) throw new Error("Legacy image exceeds 40 MB.");
    parts.push(chunk);
  }
  return Buffer.concat(parts);
}
async function makeVariants(input) {
  const result = {};
  for (const [name, edge, quality] of [
    ["small", 360, 80],
    ["thumb", 720, 80],
    ["display", 1800, 86],
  ]) {
    const { data, info } = await sharp(input, { limitInputPixels: 50000000 })
      .rotate()
      .resize({
        width: edge,
        height: edge,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality })
      .toBuffer({ resolveWithObject: true });
    result[name] = {
      buffer: data,
      width: info.width,
      height: info.height,
      bytes: data.length,
    };
  }
  return result;
}
function json(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = file + ".tmp-" + process.pid + "-" + crypto.randomUUID();
  try {
    fs.writeFileSync(temporary, JSON.stringify(data, null, 2));
    // Windows sync/virus scanners may briefly lock the destination. Preserve
    // atomic replacement: never delete or truncate the last valid checkpoint.
    for (let attempt = 0; ; attempt++) {
      try {
        fs.renameSync(temporary, file);
        break;
      } catch (error) {
        if (!["EPERM", "EACCES", "EBUSY"].includes(error.code) || attempt >= 7)
          throw error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0,
          Math.min(50 * 2 ** attempt, 500));
      }
    }
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
  }
}
async function prepareImages(
  plan,
  dir,
  onProgress = console.log,
  persistedPlan = plan,
) {
  let processed = 0,
    failures = 0,
    originalBytes = 0,
    thumbnailBytes = 0;
  for (const item of plan.items) {
    if (!item.needsImages || item.blocked) continue;
    try {
      const imageDir = path.join(dir, "images", item.id);
      const existing =
        item.prepared &&
        ["small", "thumb", "display"].every((name) =>
          fs.existsSync(path.join(dir, item.prepared[name].file)),
        );
      if (existing) {
        processed++;
        continue;
      }
      const input = await downloadSource(item.sourceImage, plan.bucket),
        variants = await makeVariants(input);
      fs.mkdirSync(imageDir, { recursive: true });
      item.prepared = {};
      for (const [name, variant] of Object.entries(variants)) {
        const relative = path.join("images", item.id, name + ".webp");
        fs.writeFileSync(path.join(dir, relative), variant.buffer);
        item.prepared[name] = {
          file: relative,
          width: variant.width,
          height: variant.height,
          bytes: variant.bytes,
          sha256: fingerprint(Array.from(variant.buffer)),
        };
      }
      item.originalBytes = input.length;
      delete item.preparationError;
      processed++;
      originalBytes += input.length;
      thumbnailBytes += variants.thumb.bytes;
      onProgress("Prepared images " + processed + ": " + item.title);
    } catch (error) {
      failures++;
      item.preparationError = error.message;
      onProgress(
        "Image preparation failed for " + item.id + ": " + error.message,
      );
    }
    json(path.join(dir, "plan.json"), persistedPlan);
  }
  return { processed, failures, originalBytes, thumbnailBytes };
}
function resolvePrepared(dir, relative) {
  const file = path.resolve(dir, relative),
    allowed = path.resolve(dir) + path.sep;
  if (!file.startsWith(allowed))
    throw new Error("Prepared image escapes the plan directory.");
  return file;
}
function rollbackPatch(item, applied, removeField) {
  return Object.fromEntries(
    Object.keys(applied)
      .filter((key) => [...IMAGE_KEYS, ...TAXONOMY_KEYS].includes(key))
      .map((key) => [
        key,
        Object.hasOwn(item.before, key) ? item.before[key] : removeField(),
      ]),
  );
}
module.exports = {
  IMAGE_KEYS,
  TAXONOMY_KEYS,
  stable,
  fingerprint,
  same,
  patchMatches,
  planArtwork,
  validatePlan,
  sourceAllowed,
  downloadSource,
  makeVariants,
  json,
  prepareImages,
  resolvePrepared,
  rollbackPatch,
  taxonomy,
};
