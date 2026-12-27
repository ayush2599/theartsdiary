import {
  categoryOptions,
  categoryKey,
  categoryLabel,
  normalizeYear,
  validateImages,
} from "./artwork";
test.each([" Urban Sketch ", "URBAN SKETCHING", "Urban Sketches"])(
  "normalizes sketch category %s",
  (value) => expect(categoryKey(value)).toBe("urban-sketches"),
);
test("keeps custom categories and friendly labels", () => {
  expect(categoryKey("B/W Portrait")).toBe("b-w-portrait");
  expect(categoryLabel("urban-sketches")).toBe("Urban Sketches");
});
test("normalizes legacy string years and rejects invalid years", () => {
  expect(normalizeYear("2024")).toBe(2024);
  expect(() => normalizeYear("unknown")).toThrow();
  expect(() => normalizeYear(0)).toThrow();
});
test("rejects unsupported, oversized and excessive reference images", () => {
  expect(() =>
    validateImages([new File(["x"], "x.svg", { type: "image/svg+xml" })]),
  ).toThrow();
  expect(() =>
    validateImages(
      Array.from(
        { length: 6 },
        () => new File(["x"], "x.png", { type: "image/png" }),
      ),
    ),
  ).toThrow();
  const large = new File(["x"], "x.jpg", { type: "image/jpeg" });
  Object.defineProperty(large, "size", { value: 16 * 1024 * 1024 });
  expect(() => validateImages([large])).toThrow();
});
test("accepts supported files and optional empty references", () => {
  expect(() => validateImages([])).not.toThrow();
  expect(() =>
    validateImages([new File(["x"], "x.jpg", { type: "image/jpeg" })]),
  ).not.toThrow();
});

test("editor and gallery use the defined categories only", () => {
  expect(categoryOptions(["Graphite", "Unknown"])).toHaveLength(19);
  expect(categoryOptions([])).toContain("urban-sketches");
  expect(categoryOptions(["Graphite"])).not.toContain("graphite");
});
