import { getSketchbookWorks } from "./gallery";
import { getUrbanShowcase } from "./gallery";
import { getGalleryPage, getFeatured, getCatalog } from "./gallery";
import {
  getDocs,
  getDoc,
  where,
  orderBy,
  limit,
  startAfter,
} from "firebase/firestore";
import { clearPublicCache } from "./cache";
jest.mock("../firebase", () => ({ db: {} }));
jest.mock("firebase/firestore", () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  getDocs: jest.fn(),
  getDoc: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  orderBy: jest.fn(),
  limit: jest.fn(),
  startAfter: jest.fn(),
}));
beforeEach(() => {
  jest.clearAllMocks();
  (getDoc as jest.Mock).mockResolvedValue({
    data: () => ({
      ready: true,
      taxonomyVersion: 2,
      categories: [],
      years: [],
    }),
  });
  clearPublicCache();
  (getDocs as jest.Mock).mockResolvedValue({ docs: [], size: 0 });
});
test("limits initial records and applies filters on the server", async () => {
  await getGalleryPage("Urban Sketching", "2024");
  expect(where).toHaveBeenCalledWith("categoryKey", "==", "urban-sketches");
  expect(where).toHaveBeenCalledWith("year", "==", 2024);
  expect(orderBy).toHaveBeenCalledWith("year", "desc");
  expect(limit).toHaveBeenCalledWith(12);
  expect(getDocs).toHaveBeenCalledTimes(1);
});
test("uses document cursor even when several records share a year", async () => {
  const cursor = { id: "last-record" } as any;
  await getGalleryPage("", "", cursor);
  expect(startAfter).toHaveBeenCalledWith(cursor);
});
test("home curation is bounded and distinct for sketches", async () => {
  await getFeatured();
  await getFeatured(true);
  expect(where).toHaveBeenCalledWith("isFeatured", "==", true);
  expect(where).toHaveBeenCalledWith("isUrbanFeatured", "==", true);
  expect(limit).toHaveBeenCalledWith(6);
  expect(limit).toHaveBeenCalledWith(4);
});
test("filter options come from a compact catalog without loading all works", async () => {
  (getDoc as jest.Mock).mockResolvedValue({
    data: () => ({
      categories: ["urban-sketches"],
      years: [2026],
      ready: true,
      taxonomyVersion: 2,
    }),
  });
  expect(await getCatalog()).toEqual({
    categories: ["urban-sketches"],
    mediums: [],
    years: [2026],
    ready: true,
  });
  expect(getDocs).not.toHaveBeenCalled();
});

test("legacy string years and categories work without migration or indexes", async () => {
  (getDoc as jest.Mock).mockResolvedValue({ data: () => undefined });
  const docs = Array.from({ length: 14 }, (_, i) => ({
    id: "id-" + i,
    data: () => ({
      title: "Legacy " + i,
      category: i === 13 ? "Urban Sketching" : "Graphite",
      year: i === 13 ? "2026" : "2024",
      imageLink: "image",
    }),
  }));
  (getDocs as jest.Mock).mockResolvedValue({ docs, size: 14 });
  const catalog = await getCatalog();
  expect(catalog.categories).toEqual(["uncategorized", "urban-sketches"]);
  expect(catalog.years).toContain(2024);
  const first = await getGalleryPage();
  expect(first.works).toHaveLength(12);
  expect(first.more).toBe(true);
  const second = await getGalleryPage("", "", first.cursor);
  expect(second.works).toHaveLength(2);
  expect(second.more).toBe(false);
  const filtered = await getGalleryPage("urban-sketches", "2026");
  expect(filtered.works.map((w) => w.title)).toEqual(["Legacy 13"]);
  expect(getDocs).toHaveBeenCalledTimes(1);
});
test("a missing composite index falls back to cached legacy data", async () => {
  (getDocs as jest.Mock)
    .mockRejectedValueOnce({ code: "failed-precondition" })
    .mockResolvedValueOnce({
      docs: [
        {
          id: "legacy",
          data: () => ({ category: "Graphite", year: "2024", title: "Legacy" }),
        },
      ],
      size: 1,
    });
  expect((await getGalleryPage("graphite", "2024")).works).toHaveLength(1);
});

test("urban showcase prioritizes curated sketches", async () => {
  (getDocs as jest.Mock).mockResolvedValueOnce({
    size: 1,
    docs: [{ id: "urban", data: () => ({ title: "Sketch" }) }],
  });
  const result = await getUrbanShowcase();
  expect(result.preview).toBe(false);
  expect(result.works[0].title).toBe("Sketch");
  expect(getDocs).toHaveBeenCalledTimes(1);
});
test("urban showcase falls back to existing work when no sketches are available", async () => {
  (getDocs as jest.Mock)
    .mockResolvedValueOnce({ size: 0, docs: [] })
    .mockResolvedValueOnce({ size: 0, docs: [] })
    .mockResolvedValueOnce({
      size: 1,
      docs: [{ id: "existing", data: () => ({ title: "Existing art" }) }],
    });
  const result = await getUrbanShowcase();
  expect(result.preview).toBe(true);
  expect(result.works[0].title).toBe("Existing art");
});

test("medium filters use array membership on the server", async () => {
  await getGalleryPage("portraits", "2024", null, "graphite");
  expect(where).toHaveBeenCalledWith("mediums", "array-contains", "graphite");
  expect(where).toHaveBeenCalledWith("categoryKey", "==", "portraits");
});
test("legacy filter matches canonical IDs whose labels differ", async () => {
  (getDoc as jest.Mock).mockResolvedValue({
    data: () => ({ ready: true, taxonomyVersion: 1 }),
  });
  (getDocs as jest.Mock).mockResolvedValue({
    docs: [
      {
        id: "a",
        data: () => ({
          category: "Architecture & Cityscapes",
          medium: "Ink",
          year: "2024",
        }),
      },
    ],
    size: 1,
  });
  expect(
    (await getGalleryPage("architecture", "2024", null, "pen-and-ink")).works,
  ).toHaveLength(1);
});

test("legacy data is sorted newest year first before it is paginated", async () => {
  (getDoc as jest.Mock).mockResolvedValue({ data: () => undefined });
  const years = [
    2018, 2024, 2020, 2023, 2019, 2022, 2017, 2024, 2021, 2020, 2018, 2023,
    2022, 2019,
  ];
  (getDocs as jest.Mock).mockResolvedValue({
    docs: years.map((year, index) => ({
      id: String(index),
      data: () => ({
        title: "Work " + index,
        year: String(year),
        category: "Graphite",
      }),
    })),
    size: years.length,
  });
  const first = await getGalleryPage(),
    second = await getGalleryPage("", "", first.cursor);
  expect(
    [...first.works, ...second.works].map((work) => Number(work.year)),
  ).toEqual([...years].sort((a, b) => b - a));
});

test("sketchbook reads the complete metadata once and reuses it for filtered editions", async () => {
  const docs = [
    {
      id: "older",
      data: () => ({
        title: "Older",
        year: 2018,
        categoryKey: "portraits",
        category: "Portraits",
        mediums: ["graphite"],
        taxonomyVersion: 2,
      }),
    },
    {
      id: "newer",
      data: () => ({
        title: "Newer",
        year: 2024,
        categoryKey: "urban-sketches",
        category: "Urban Sketches",
        mediums: ["pen-and-ink"],
        taxonomyVersion: 2,
      }),
    },
  ];
  (getDocs as jest.Mock).mockResolvedValue({ docs, size: 2 });
  expect((await getSketchbookWorks()).map((w) => w.title)).toEqual([
    "Older",
    "Newer",
  ]);
  expect(
    (await getSketchbookWorks("portraits", "2018", "graphite")).map(
      (w) => w.title,
    ),
  ).toEqual(["Older"]);
  expect(await getSketchbookWorks("portraits", "2024", "graphite")).toEqual([]);
  expect(getDocs).toHaveBeenCalledTimes(1);
  expect(limit).not.toHaveBeenCalled();
});
