import { useRef, useState } from "react";
import { collection, doc, setDoc, deleteField } from "firebase/firestore";
import { db } from "../firebase";
import { uploadPublicImage, cleanupUploads, ImageFields } from "../lib/images";
import { normalizeYear, validateImages } from "../lib/artwork";
import {
  PhotoSelection,
  ArtworkPhoto,
  validatePhotoSelection,
  MAX_WORK_IMAGES,
} from "../lib/artworkImages";
import { validateArtworkTaxonomy } from "../lib/taxonomy";
import { clearPublicCache } from "../lib/cache";
import { rebuildCatalog } from "../lib/gallery";
export function useArtworkEntry() {
  const uploads = useRef(new Map<string, { file: File; image: ImageFields }>()),
    newId = useRef<string>(),
    lock = useRef(false);
  const [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(0);
  async function save(data: any, selection: PhotoSelection, id?: string) {
    if (lock.current) throw new Error("A save is already in progress.");
    lock.current = true;
    setBusy(true);
    setProgress(0);
    let committed = false;
    const selectedUploads: ImageFields[] = [];
    try {
      validatePhotoSelection(selection);
      const files = selection.photos.flatMap((photo) =>
        photo.file ? [photo.file] : [],
      );
      validateImages(files, MAX_WORK_IMAGES);
      const normalized = {
        ...data,
        ...validateArtworkTaxonomy(data),
        year: normalizeYear(data.year),
      };
      delete normalized.id;
      if (!id && !newId.current)
        newId.current = doc(collection(db, "myWorks")).id;
      const target = doc(db, "myWorks", id || newId.current!);
      const images: ArtworkPhoto[] = [];
      let completed = 0;
      for (const photo of selection.photos) {
        if (!photo.file) {
          images.push({ ...photo.image!, id: photo.id });
          continue;
        }
        let cached = uploads.current.get(photo.id);
        if (cached?.file !== photo.file) {
          const uploadIndex = completed;
          const image = await uploadPublicImage(
            photo.file,
            "images/" + target.id,
            (n) =>
              setProgress(Math.round((uploadIndex * 100 + n) / files.length)),
          );
          cached = { file: photo.file, image };
          uploads.current.set(photo.id, cached);
        }
        selectedUploads.push(cached.image);
        images.push({ ...cached.image, id: photo.id });
        completed++;
        setProgress(Math.round((completed / files.length) * 100));
      }
      const cover = images.find(
        (image) => image.id === selection.coverImageId,
      )!;
      // Mirror the cover in legacy fields so existing cards and older clients keep working.
      await setDoc(
        target,
        {
          ...normalized,
          images,
          coverImageId: cover.id,
          featuredImageId: selection.featuredImageId,
          imageLink: cover.imageLink,
          thumbLink: cover.thumbLink || "",
          smallLink: cover.smallLink || "",
          originalLink: cover.originalLink || cover.imageLink,
          imageWidth: cover.imageWidth ?? deleteField(),
          imageHeight: cover.imageHeight ?? deleteField(),
          storagePaths: Array.from(
            new Set([
              ...(data.storagePaths || []),
              ...images.flatMap((image) => image.storagePaths || []),
            ]),
          ),
        },
        { merge: true },
      );
      committed = true;
      uploads.current.clear();
      setProgress(100);
      clearPublicCache();
      try {
        await rebuildCatalog();
      } catch {
        return "Saved. Filter options could not be refreshed; rebuild the catalog in Gallery tools.";
      }
      return "Saved successfully.";
    } catch (error: any) {
      let failed: string[] = [];
      if (
        !committed &&
        ["permission-denied", "invalid-argument", "unauthenticated"].includes(
          error.code,
        )
      ) {
        failed = await cleanupUploads(
          selectedUploads.flatMap((image) => image.storagePaths),
        );
        uploads.current.forEach((cached, key) => {
          if (selectedUploads.includes(cached.image))
            uploads.current.delete(key);
        });
      }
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
