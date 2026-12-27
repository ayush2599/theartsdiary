import { inferArtworkTaxonomy, taxonomy } from "../../lib/taxonomy";
import React, { useRef, useState } from "react";
import {
  collection,
  getDoc,
  getDocs,
  doc,
  updateDoc,
  setDoc,
  query,
  orderBy,
  documentId,
  limit,
  startAfter,
  QueryDocumentSnapshot,
  DocumentData,
} from "firebase/firestore";
import { Link } from "react-router-dom";
import { db } from "../../firebase";
import { normalizeYear } from "../../lib/artwork";
import { uploadPublicImage, cleanupUploads } from "../../lib/images";
import { clearPublicCache } from "../../lib/cache";
type Row = { id: string; data: any; collection: string };
export default function GalleryTools() {
  const [rows, setRows] = useState<Row[]>([]),
    [log, setLog] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [reviewed, setReviewed] = useState(false),
    [progress, setProgress] = useState(0),
    lock = useRef(false);
  const append = (message: string) =>
    setLog((previous) => [...previous, message]);
  async function scan() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setReviewed(false);
    setLog([]);
    try {
      const all: Row[] = [];
      for (const name of ["myWorks", "commissionWorks", "testimonials"]) {
        let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
        while (true) {
          const constraints: any[] = [orderBy(documentId()), limit(50)];
          if (cursor) constraints.push(startAfter(cursor));
          const page = await getDocs(
            query(collection(db, name), ...constraints),
          );
          all.push(
            ...page.docs.map((d) => ({
              id: d.id,
              data: d.data(),
              collection: name,
            })),
          );
          if (page.size < 50) break;
          cursor = page.docs[page.docs.length - 1];
        }
      }
      setRows(all);
      setReviewed(true);
      append(
        "Reviewed " +
          all.length +
          " entries. " +
          all.filter((r) => !r.data.smallLink || !r.data.thumbLink).length +
          " need image variants. No records have been changed.",
      );
    } catch (e: any) {
      append("Review failed: " + e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function apply() {
    if (lock.current || !reviewed) return;
    lock.current = true;
    setBusy(true);
    const categories = new Set<string>(),
      years = new Set<number>();
    let failures = 0;
    try {
      // Mark the catalog incomplete until every artwork is normalized. Rules must restrict this write to admins.
      await setDoc(
        doc(db, "gallery", "catalog"),
        { ready: false },
        { merge: true },
      );
      for (const row of rows) {
        let uploaded: any;
        let committed = false;
        try {
          const fresh = await getDoc(doc(db, row.collection, row.id));
          if (
            !fresh.exists() ||
            JSON.stringify(fresh.data()) !== JSON.stringify(row.data)
          )
            throw new Error(
              "Entry changed after review. Review again before applying.",
            );
          const normalized: any = {};
          if ("year" in row.data || row.collection === "myWorks")
            normalized.year = normalizeYear(row.data.year);
          if (row.collection === "myWorks") {
            Object.assign(normalized, inferArtworkTaxonomy(row.data).fields);
          }
          if (
            (!row.data.smallLink || !row.data.thumbLink) &&
            row.data.imageLink
          ) {
            const url = new URL(row.data.imageLink);
            if (url.protocol !== "https:")
              throw new Error("Only HTTPS image URLs can be migrated.");
            const response = await fetch(url.href);
            if (!response.ok)
              throw new Error("Image download failed: " + response.status);
            const blob = await response.blob();
            const prefix =
              row.collection === "myWorks"
                ? "images"
                : row.collection === "testimonials"
                  ? "testimonialImages"
                  : "commissionWorkImages";
            uploaded = await uploadPublicImage(
              new File([blob], "migration", { type: blob.type }),
              prefix + "/" + row.id,
              setProgress,
            );
            Object.assign(normalized, uploaded, {
              legacyImageLink: row.data.imageLink,
            });
          }
          await updateDoc(doc(db, row.collection, row.id), normalized);
          committed = true;
          if (row.collection === "myWorks") {
            categories.add(normalized.categoryKey);
            years.add(normalized.year);
          }
          append("Updated " + row.collection + "/" + row.id);
        } catch (e: any) {
          failures++;
          if (uploaded && !committed) {
            const failed = await cleanupUploads(uploaded.storagePaths);
            if (failed.length) append("Cleanup needed: " + failed.join(", "));
          }
          append("FAILED " + row.collection + "/" + row.id + ": " + e.message);
        }
      }
      if (!failures) {
        await setDoc(doc(db, "gallery", "catalog"), {
          categories: Array.from(categories),
          years: Array.from(years),
          ready: true,
          taxonomyVersion: taxonomy.version,
          mediums: Array.from(
            new Set(
              rows
                .filter((r) => r.collection === "myWorks")
                .flatMap((r) => inferArtworkTaxonomy(r.data).fields.mediums),
            ),
          ),
          updatedAt: new Date().toISOString(),
        });
        append("Migration complete. Filter catalog rebuilt.");
      } else
        append(
          "Completed with " +
            failures +
            " failures. Fix the reported entries and review again. Catalog remains incomplete.",
        );
      clearPublicCache();
      setReviewed(false);
    } catch (e: any) {
      append("Migration stopped: " + e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function download() {
    const blob = new Blob([JSON.stringify(rows, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "artwork-migration-backup.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <main
      className="padded-container"
      style={{ paddingTop: 35, paddingBottom: 40 }}
    >
      <Link to="/admin">Back to admin</Link>
      <h1>Gallery tools</h1>
      <p>
        Review existing artwork, download its metadata backup, then generate
        image variants and normalize category/year fields. Original Storage
        objects are retained. Existing entries are processed sequentially; a
        rerun skips completed image conversions.
      </p>
      <p>
        Complete the Firebase rules, indexes and Storage CORS setup in
        docs/OPERATIONS.md before applying changes.
      </p>
      <button
        className="btn btn-container-action me-2 mt-3"
        disabled={busy}
        onClick={scan}
      >
        1. Review existing entries
      </button>
      {reviewed && (
        <>
          <button
            className="btn btn-container-action me-2 mt-3"
            disabled={busy}
            onClick={download}
          >
            2. Download metadata backup
          </button>
          <button
            className="btn btn-container-action me-2 mt-3"
            disabled={busy}
            onClick={apply}
          >
            3. Apply migration and rebuild filters
          </button>
        </>
      )}
      {busy && <p role="status">Processing… {progress}%</p>}
      <pre
        role="log"
        style={{ whiteSpace: "pre-wrap", maxHeight: 500, overflow: "auto" }}
      >
        {log.join("\n")}
      </pre>
    </main>
  );
}
