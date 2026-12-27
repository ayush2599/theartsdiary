import { taxonomy } from "./taxonomy";
export const PAGE_SIZE = 12;
export function categoryKey(value: string): string {
  const key = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return ["urban-sketch", "urban-sketching", "urban-sketches"].includes(key)
    ? "urban-sketches"
    : key || "uncategorized";
}
export function categoryLabel(value: string): string {
  return value === "urban-sketches"
    ? "Urban Sketches"
    : value
        .split("-")
        .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
        .join(" ");
}
export function normalizeYear(value: unknown): number {
  const year = Number(value);
  if (
    !Number.isInteger(year) ||
    year < 1000 ||
    year > new Date().getFullYear() + 1
  )
    throw new Error("Enter a valid artwork year.");
  return year;
}
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export function validateImages(files: File[], maxCount = 5): void {
  if (files.length > maxCount)
    throw new Error("Choose at most " + maxCount + " images.");
  for (const file of files) {
    if (!IMAGE_TYPES.includes(file.type))
      throw new Error("Choose JPEG, PNG or WebP images.");
    if (!file.size || file.size > 15 * 1024 * 1024)
      throw new Error("Each image must be between 1 byte and 15 MB.");
  }
}

export const DEFAULT_CATEGORIES = taxonomy.categories.map(
  (option) => option.id,
);
export function categoryOptions(_categories: string[]) {
  return DEFAULT_CATEGORIES;
}
