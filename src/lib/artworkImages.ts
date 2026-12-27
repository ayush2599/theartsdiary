import { ImageFields } from "./images";
export const MAX_WORK_IMAGES = 10;
export interface ArtworkPhoto extends Partial<Omit<ImageFields, "imageLink">> {
  id: string;
  imageLink: string;
}
export interface PhotoDraft {
  id: string;
  image?: ArtworkPhoto;
  file?: File;
}
export interface PhotoSelection {
  photos: PhotoDraft[];
  coverImageId: string;
  featuredImageId: string;
}
export interface WorkImages {
  imageLink: string;
  thumbLink?: string;
  smallLink?: string;
  originalLink?: string;
  imageWidth?: number;
  imageHeight?: number;
  storagePaths?: string[];
  images?: ArtworkPhoto[];
  coverImageId?: string;
  featuredImageId?: string;
}
const keys = [
  "imageLink",
  "thumbLink",
  "smallLink",
  "originalLink",
  "imageWidth",
  "imageHeight",
  "storagePaths",
] as const;
function photoFields(source: any, id: string): ArtworkPhoto {
  return Object.fromEntries([
    ["id", id],
    ...keys
      .filter((key) => source[key] !== undefined)
      .map((key) => [key, source[key]]),
  ]) as unknown as ArtworkPhoto;
}
export function getArtworkImages(work: WorkImages): ArtworkPhoto[] {
  const photos = Array.isArray(work.images)
    ? work.images
        .filter(
          (image) =>
            image && typeof image.imageLink === "string" && image.imageLink,
        )
        .map((image, index) => photoFields(image, image.id || "image-" + index))
    : [];
  return photos.length
    ? photos
    : work.imageLink
      ? [photoFields(work, "legacy")]
      : [];
}
export function getArtworkImage(
  work: WorkImages,
  purpose: "cover" | "featured" = "cover",
): ArtworkPhoto {
  const photos = getArtworkImages(work),
    cover = photos.find((image) => image.id === work.coverImageId) || photos[0];
  return (
    (purpose === "featured"
      ? photos.find((image) => image.id === work.featuredImageId) || cover
      : cover) || { id: "empty", imageLink: "" }
  );
}
export function createPhotoSelection(work: WorkImages): PhotoSelection {
  const photos = getArtworkImages(work);
  return {
    photos: photos.map((image) => ({ id: image.id, image })),
    coverImageId: getArtworkImage(work).id,
    featuredImageId: getArtworkImage(work, "featured").id,
  };
}
export function removePhoto(
  selection: PhotoSelection,
  id: string,
): PhotoSelection {
  const photos = selection.photos.filter((photo) => photo.id !== id),
    first = photos[0]?.id || "";
  return {
    photos,
    coverImageId:
      selection.coverImageId === id ? first : selection.coverImageId,
    featuredImageId:
      selection.featuredImageId === id ? first : selection.featuredImageId,
  };
}
export function validatePhotoSelection(selection: PhotoSelection) {
  if (!selection.photos.length)
    throw new Error("Add at least one artwork image.");
  if (selection.photos.length > MAX_WORK_IMAGES)
    throw new Error("Choose at most " + MAX_WORK_IMAGES + " artwork images.");
  const ids = selection.photos.map((photo) => photo.id);
  if (ids.some((id) => !id) || new Set(ids).size !== ids.length)
    throw new Error("Artwork images must have unique identifiers.");
  if (
    !ids.includes(selection.coverImageId) ||
    !ids.includes(selection.featuredImageId)
  )
    throw new Error("Choose a cover and featured image from this work.");
  if (selection.photos.some((photo) => !photo.file && !photo.image?.imageLink))
    throw new Error("An artwork image is missing. Remove it and add it again.");
}
