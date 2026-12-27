import { useRef, useState } from "react";
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { uploadPublicImage, cleanupUploads, ImageFields } from "../lib/images";
import { rebuildCatalog } from "../lib/gallery";
import { normalizeYear } from "../lib/artwork";
import { clearPublicCache } from "../lib/cache";
import { validateArtworkTaxonomy } from "../lib/taxonomy";
export function useImageEntry(collectionName: string, prefix: string) {
  const pending = useRef<{ file: File; uploaded: ImageFields } | null>(null),
    newId = useRef<string>(),
    lock = useRef(false),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(0);
  async function save(
    data: any,
    file: File | null,
    id?: string,
  ): Promise<string> {
    if (lock.current) throw new Error("A save is already in progress.");
    lock.current = true;
    setBusy(true);
    setProgress(0);
    let uploaded: ImageFields | undefined,
      committed = false;
    try {
      if (!file && !data.imageLink) throw new Error("Choose an image first.");
      const normalized = { ...data };
      delete normalized.id;
      if ("year" in normalized)
        normalized.year = normalizeYear(normalized.year);
      if ("stars" in normalized) normalized.stars = Number(normalized.stars);
      if (collectionName === "myWorks")
        Object.assign(normalized, validateArtworkTaxonomy(normalized));
      if (!id && !newId.current)
        newId.current = doc(collection(db, collectionName)).id;
      const target = doc(db, collectionName, id || newId.current!);
      if (file) {
        // A previous write may have succeeded despite a lost response. Retain its objects for rollback.
        if (pending.current && pending.current.file !== file)
          pending.current = null;
        uploaded =
          pending.current?.uploaded ||
          (await uploadPublicImage(
            file,
            prefix + "/" + target.id,
            setProgress,
          ));
        pending.current = { file, uploaded };
      }
      await setDoc(target, { ...normalized, ...uploaded }, { merge: true });
      committed = true;
      pending.current = null;
      clearPublicCache();
      if (collectionName === "myWorks") {
        try {
          await rebuildCatalog();
        } catch {
          return "Saved. Filter options could not be refreshed; rebuild the catalog in Gallery tools.";
        }
      }
      return "Saved successfully.";
    } catch (error: any) {
      const definitelyRejected = [
        "permission-denied",
        "invalid-argument",
        "unauthenticated",
      ].includes(error.code);
      const failed =
        uploaded && !committed && definitelyRejected
          ? await cleanupUploads(uploaded.storagePaths)
          : [];
      if (definitelyRejected && !failed.length) pending.current = null;
      throw new Error(
        (error.message || "Could not save. Please retry.") +
          (failed.length
            ? " Some uploaded files could not be removed; review Storage before retrying."
            : ""),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { save, busy, progress };
}
