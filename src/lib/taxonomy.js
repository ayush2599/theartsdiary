import taxonomy from "../config/artwork-taxonomy.json";
const slug = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
function match(group, value) {
  const key = slug(value);
  return taxonomy[group].find((option) =>
    [option.id, option.label, ...option.aliases].some(
      (alias) => slug(alias) === key,
    ),
  );
}
function labelFor(group, value) {
  return match(group, value)?.label || String(value || "");
}
function contains(text, value) {
  const source = " " + slug(text) + " ",
    needle = slug(value);
  return source
    .replace(/-/g, " ")
    .includes(" " + needle.replace(/-/g, " ") + " ");
}
function inferArtworkTaxonomy(data) {
  const legacy = data.legacyCategory || data.category || "",
    notes = [];
  const category =
    match("categories", data.categoryKey) || match("categories", data.category);
  let mediums = [];
  if (Array.isArray(data.mediums) && data.mediums.length)
    mediums = data.mediums
      .map((value) => match("mediums", value)?.id)
      .filter(Boolean);
  if (!mediums.length) {
    const text = data.medium || legacy;
    const exact = match("mediums", text);
    mediums = exact
      ? [exact.id]
      : taxonomy.mediums
          .filter(
            (option) =>
              !["other", "unspecified", "mixed-media"].includes(option.id) &&
              [option.label, option.id, ...option.aliases].some((alias) =>
                contains(text, alias),
              ),
          )
          .map((option) => option.id);
  }
  // A ballpoint pen is distinct from the generic pen-and-ink choice; oil pastel is distinct from oil paint.
  if (mediums.includes("ballpoint-pen"))
    mediums = mediums.filter((value) => value !== "pen-and-ink");
  if (mediums.includes("oil-pastels"))
    mediums = mediums.filter(
      (value) => !["oil", "soft-pastels"].includes(value),
    );
  if (!mediums.length) {
    mediums = ["unspecified"];
    notes.push("Medium not explicit in existing metadata.");
  }
  const explicitStyle = match("styles", data.style),
    explicitFormat = match("formats", data.format);
  const legacyStyles = taxonomy.styles.filter(
    (option) =>
      !["other", "unspecified"].includes(option.id) &&
      [option.label, option.id, ...option.aliases].some((alias) =>
        contains(legacy, alias),
      ),
  );
  const style =
    explicitStyle?.id ||
    legacyStyles.sort((a, b) => b.id.length - a.id.length)[0]?.id ||
    "unspecified";
  const format =
    explicitFormat?.id ||
    taxonomy.formats.find(
      (option) =>
        !["standard", "other", "unspecified"].includes(option.id) &&
        [option.id, option.label, ...option.aliases].some((alias) =>
          contains(legacy, alias),
        ),
    )?.id ||
    "unspecified";
  if (!category || category.id === "uncategorized")
    notes.push("Collection/subject not explicit; kept Uncategorized.");
  const ids = Array.from(new Set(mediums));
  return {
    fields: {
      category: category?.label || "Uncategorized",
      categoryKey: category?.id || "uncategorized",
      mediums: ids,
      medium: ids.map((id) => labelFor("mediums", id)).join(" + "),
      style,
      format,
      taxonomyVersion: taxonomy.version,
      legacyCategory: legacy,
    },
    notes,
  };
}
function validateArtworkTaxonomy(data) {
  const category = match("categories", data.categoryKey || data.category);
  if (!category) throw new Error("Choose a category from the list.");
  if (!Array.isArray(data.mediums) || !data.mediums.length)
    throw new Error("Choose at least one medium.");
  const mediums = data.mediums.map((value) => match("mediums", value)?.id);
  if (mediums.some((value) => !value))
    throw new Error("Choose media from the list.");
  if (mediums.includes("unspecified") && mediums.length > 1)
    throw new Error("Remove Not specified when choosing a medium.");
  const style = match("styles", data.style),
    format = match("formats", data.format);
  if (!style || !format)
    throw new Error("Choose style and format from their lists.");
  const unique = Array.from(new Set(mediums));
  return {
    category: category.label,
    categoryKey: category.id,
    mediums: unique,
    medium: unique.map((id) => labelFor("mediums", id)).join(" + "),
    style: style.id,
    format: format.id,
    taxonomyVersion: taxonomy.version,
  };
}
export {
  taxonomy,
  slug,
  match,
  labelFor,
  inferArtworkTaxonomy,
  validateArtworkTaxonomy,
};
