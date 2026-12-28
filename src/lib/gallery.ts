import { inferArtworkTaxonomy, taxonomy, match } from "./taxonomy";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  QueryDocumentSnapshot,
  DocumentData,
  QueryConstraint,
  setDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { myWork } from "../interface/myWork";
import { categoryKey, PAGE_SIZE } from "./artwork";
import { cached, clearPublicCache } from "./cache";
export interface GalleryPage {
  works: myWork[];
  cursor: QueryDocumentSnapshot<DocumentData> | null;
  more: boolean;
}
export interface GalleryCatalog {
  categories: string[];
  years: number[];
  ready: boolean;
  mediums?: string[];
}
export const toWork = (d: QueryDocumentSnapshot<DocumentData>) =>
  ({
    ...d.data(),
    ...inferArtworkTaxonomy(d.data()).fields,
    id: d.id,
  }) as myWork;
function legacyRecords() {
  return cached(
    "legacy-artwork-index",
    async () => (await getDocs(collection(db, "myWorks"))).docs,
  );
}
export function getCatalog(): Promise<GalleryCatalog> {
  return cached("catalog", async () => {
    try {
      const snapshot = await getDoc(doc(db, "gallery", "catalog"));
      const data = snapshot.data();
      if (data?.ready && data.taxonomyVersion === taxonomy.version)
        return {
          categories: data.categories || [],
          years: data.years || [],
          ready: true,
          mediums: data.mediums || [],
        };
    } catch {
      /* Existing public artwork remains usable if the new catalog is not yet permitted. */
    }
    const records = await legacyRecords();
    return {
      categories: Array.from(
        new Set(
          records.map((d) => inferArtworkTaxonomy(d.data()).fields.categoryKey),
        ),
      ),
      years: Array.from(
        new Set(
          records
            .map((d) => Number(d.data().year))
            .filter((y) => Number.isInteger(y) && y >= 1000),
        ),
      ),
      ready: false,
      mediums: Array.from(
        new Set(
          records.flatMap((d) => inferArtworkTaxonomy(d.data()).fields.mediums),
        ),
      ),
    };
  });
}
async function legacyPage(
  category: string,
  year: string,
  cursor: GalleryPage["cursor"],
  medium = "",
): Promise<GalleryPage> {
  const records = (await legacyRecords())
    .filter((d) => {
      const raw = d.data();
      const data = {
        ...raw,
        ...inferArtworkTaxonomy(raw).fields,
        year: raw.year,
      };
      return (
        (!category ||
          data.categoryKey ===
            (match("categories", category)?.id || categoryKey(category))) &&
        (!year || Number(data.year) === Number(year)) &&
        (!medium || data.mediums.includes(medium))
      );
    })
    .sort(
      (a, b) =>
        Number(b.data().year || 0) - Number(a.data().year || 0) ||
        a.id.localeCompare(b.id),
    );
  const start = cursor
    ? Math.max(0, records.findIndex((d) => d.id === cursor.id) + 1)
    : 0;
  const page = records.slice(start, start + PAGE_SIZE);
  return {
    works: page.map(toWork),
    cursor: page[page.length - 1] || null,
    more: start + PAGE_SIZE < records.length,
  };
}
// Preserve the query mode for a loaded cursor, even if catalog setup changes mid-visit.
const legacyCursors = new WeakSet<QueryDocumentSnapshot<DocumentData>>();
export function getGalleryPage(
  category = "",
  year = "",
  cursor: GalleryPage["cursor"] = null,
  medium = "",
): Promise<GalleryPage> {
  const legacyMedium = match("mediums", category);
  if (legacyMedium && !match("categories", category)) {
    medium = medium || legacyMedium.id;
    category = "";
  }
  return cached(
    ["gallery", category, year, medium, cursor?.id || "first"].join(":"),
    async () => {
      const catalog = await getCatalog();
      const fallback = async () => {
        const page = await legacyPage(category, year, cursor, medium);
        if (page.cursor) legacyCursors.add(page.cursor);
        return page;
      };
      if (!catalog.ready || (cursor && legacyCursors.has(cursor)))
        return fallback();
      const constraints: QueryConstraint[] = [];
      if (category)
        constraints.push(where("categoryKey", "==", categoryKey(category)));
      if (year) constraints.push(where("year", "==", Number(year)));
      if (medium) constraints.push(where("mediums", "array-contains", medium));
      constraints.push(orderBy("year", "desc"));
      if (cursor) constraints.push(startAfter(cursor));
      constraints.push(limit(PAGE_SIZE));
      try {
        const snapshot = await getDocs(
          query(collection(db, "myWorks"), ...constraints),
        );
        return {
          works: snapshot.docs.map(toWork),
          cursor: snapshot.docs[snapshot.docs.length - 1] || null,
          more: snapshot.size === PAGE_SIZE,
        };
      } catch (error: any) {
        if (error.code === "failed-precondition") return fallback();
        throw error;
      }
    },
  );
}
export function getFeatured(urban = false): Promise<myWork[]> {
  return cached("featured:" + urban, async () => {
    const snapshot = await getDocs(
      query(
        collection(db, "myWorks"),
        where(urban ? "isUrbanFeatured" : "isFeatured", "==", true),
        limit(urban ? 4 : 6),
      ),
    );
    return snapshot.docs
      .map(toWork)
      .sort((a, b) => Number(b.year) - Number(a.year));
  });
}
export async function rebuildCatalog() {
  const snapshot = await getDocs(collection(db, "myWorks")),
    categories = new Set<string>(),
    years = new Set<number>(),
    mediums = new Set<string>();
  let ready = true;
  snapshot.docs.forEach((d) => {
    const data = d.data(),
      key = inferArtworkTaxonomy(data).fields.categoryKey;
    inferArtworkTaxonomy(data).fields.mediums.forEach((value) =>
      mediums.add(value),
    );
    categories.add(key);
    const year = Number(data.year);
    if (Number.isInteger(year) && year >= 1000) years.add(year);
    if (
      typeof data.year !== "number" ||
      data.categoryKey !== key ||
      data.taxonomyVersion !== taxonomy.version
    )
      ready = false;
  });
  await setDoc(doc(db, "gallery", "catalog"), {
    categories: Array.from(categories),
    years: Array.from(years),
    ready,
    taxonomyVersion: taxonomy.version,
    mediums: Array.from(mediums),
    updatedAt: new Date().toISOString(),
  });
  clearPublicCache();
}

export function getUrbanShowcase(): Promise<{
  works: myWork[];
  preview: boolean;
}> {
  return cached("urban-showcase", async () => {
    const curated = await getDocs(
      query(
        collection(db, "myWorks"),
        where("isUrbanFeatured", "==", true),
        limit(12),
      ),
    );
    if (curated.size)
      return { works: curated.docs.map(toWork), preview: false };
    const sketches = await getDocs(
      query(
        collection(db, "myWorks"),
        where("categoryKey", "==", "urban-sketches"),
        limit(12),
      ),
    );
    if (sketches.size)
      return { works: sketches.docs.map(toWork), preview: false };
    return { works: (await getGalleryPage()).works, preview: true };
  });
}

// The book needs the complete chronology, not a reversed newest-first page.
// Reuse the two-minute metadata cache; images still load only near the active page.
export function getSketchbookWorks(
  category = "",
  year = "",
  medium = "",
): Promise<myWork[]> {
  return legacyRecords().then((records) =>
    records
      .map(toWork)
      .filter(
        (work) =>
          (!category ||
            work.categoryKey ===
              (match("categories", category)?.id || categoryKey(category))) &&
          (!year || Number(work.year) === Number(year)) &&
          (!medium || work.mediums?.includes(medium)),
      ),
  );
}
