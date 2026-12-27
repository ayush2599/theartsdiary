import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from "firebase/storage";
import { storage } from "../firebase";
import { validateImages } from "./artwork";
export interface ImageFields {
  imageLink: string;
  thumbLink: string;
  smallLink: string;
  imageWidth: number;
  imageHeight: number;
  originalLink?: string;
  storagePaths: string[];
}
export const PUBLIC_CACHE = "public,max-age=31536000,immutable";
export const PRIVATE_CACHE = "private,no-store,max-age=0";
export function uniqueImagePath(prefix: string, name: string) {
  return prefix + "/" + crypto.randomUUID() + "/" + name;
}
export async function resizeImage(
  file: Blob,
  maxWidth: number,
  quality = 0.8,
): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 50000000)
      throw new Error(
        "Image dimensions are too large. Choose an image under 50 megapixels.",
      );
    const scale = Math.min(1, maxWidth / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale)),
      height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error("Image processing is unavailable in this browser.");
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Could not process image."))),
        "image/webp",
        quality,
      ),
    );
    return { blob, width, height };
  } finally {
    bitmap.close();
  }
}
function upload(
  path: string,
  blob: Blob,
  cacheControl: string,
  progress: (n: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(ref(storage, path), blob, {
      contentType: blob.type,
      cacheControl,
    });
    task.on(
      "state_changed",
      (s) => progress(s.totalBytes ? s.bytesTransferred / s.totalBytes : 0),
      reject,
      () => getDownloadURL(task.snapshot.ref).then(resolve, reject),
    );
  });
}
export async function cleanupUploads(paths: string[]): Promise<string[]> {
  const failed: string[] = [];
  await Promise.all(
    paths.map(async (path) => {
      try {
        await deleteObject(ref(storage, path));
      } catch (e: any) {
        if (e.code !== "storage/object-not-found") failed.push(path);
      }
    }),
  );
  return failed;
}
export async function uploadPublicImage(
  file: File,
  prefix: string,
  progress: (n: number) => void,
): Promise<ImageFields> {
  validateImages([file], 1);
  const base = prefix + "/" + crypto.randomUUID(),
    paths: string[] = [];
  try {
    const small = await resizeImage(file, 360),
      thumb = await resizeImage(file, 720),
      display = await resizeImage(file, 1800, 0.86);
    const variants = [
      { name: "small", ...small },
      { name: "thumb", ...thumb },
      { name: "display", ...display },
      { name: "original", blob: file },
    ];
    const urls: string[] = [];
    for (let i = 0; i < variants.length; i++) {
      const variant = variants[i],
        p =
          base +
          "/" +
          variant.name +
          (i === 3 ? "." + file.type.split("/")[1] : ".webp");
      paths.push(p);
      urls.push(
        await upload(p, variant.blob, PUBLIC_CACHE, (n) =>
          progress(Math.round(((i + n) / variants.length) * 100)),
        ),
      );
    }
    return {
      smallLink: urls[0],
      thumbLink: urls[1],
      imageLink: urls[2],
      originalLink: urls[3],
      imageWidth: display.width,
      imageHeight: display.height,
      storagePaths: paths,
    };
  } catch (error) {
    const failed = await cleanupUploads(paths);
    if (failed.length) console.warn("Upload cleanup needs retry", failed);
    throw error;
  }
}
export async function uploadReferences(
  files: File[],
  prefix: string,
  progress: (n: number) => void,
): Promise<{ urls: string[]; paths: string[] }> {
  validateImages(files);
  const urls: string[] = [],
    paths: string[] = [];
  try {
    for (let i = 0; i < files.length; i++) {
      const image = await resizeImage(files[i], 2200, 0.88);
      const p = uniqueImagePath(prefix, "reference.webp");
      paths.push(p);
      urls.push(
        await upload(p, image.blob, PRIVATE_CACHE, (n) =>
          progress(Math.round(((i + n) / files.length) * 100)),
        ),
      );
    }
    return { urls, paths };
  } catch (error) {
    const failed = await cleanupUploads(paths);
    if (failed.length) console.warn("Upload cleanup needs retry", failed);
    throw error;
  }
}
