import { myWork } from "../../interface/myWork";
import { labelFor } from "../../lib/taxonomy";
const meaningful = (value?: string) =>
  !!value?.trim() &&
  !["unspecified", "uncategorized", "not specified"].includes(
    value.trim().toLowerCase(),
  );
export function studioNotes(work?: myWork) {
  if (!work)
    return {
      title: "The Arts Diary",
      year: "",
      facts: [] as string[][],
      story: "",
    };
  const medium =
    work.mediums
      ?.filter(meaningful)
      .map((m) => labelFor("mediums", m))
      .join(" + ") ||
    work.medium ||
    "";
  const facts = [
    ["Medium", medium],
    [
      "Collection",
      labelFor("categories", work.categoryKey || work.category || ""),
    ],
    ["Dimensions", work.size],
    ["Location", work.location || ""],
  ].filter(([, value]) => meaningful(value));
  const raw = (work.story || work.description || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ");
  const decoder = document.createElement("textarea");
  decoder.innerHTML = raw;
  const full = decoder.value.replace(/\s+/g, " ").trim();
  const story =
    full.length > 260 ? full.slice(0, 257).replace(/\s+\S*$/, "") + "…" : full;
  return {
    title: work.title,
    year: work.year ? String(work.year) : "",
    facts,
    story,
  };
}
