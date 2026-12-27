import { renderHook, act } from "@testing-library/react";
import { useArtworkEntry } from "./useArtworkEntry";
import { createPhotoSelection, PhotoSelection } from "../lib/artworkImages";
import { setDoc, doc } from "firebase/firestore";
import { uploadPublicImage, cleanupUploads } from "../lib/images";
jest.mock("../firebase", () => ({ db: {} }));
jest.mock("firebase/firestore", () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  setDoc: jest.fn(),
  deleteField: jest.fn(() => null),
}));
jest.mock("../lib/images", () => ({
  uploadPublicImage: jest.fn(),
  cleanupUploads: jest.fn(),
}));
jest.mock("../lib/gallery", () => ({
  rebuildCatalog: jest.fn().mockResolvedValue(undefined),
}));
const data = {
  title: "Artwork",
  year: 2024,
  categoryKey: "anime-manga",
  mediums: ["graphite"],
  style: "illustrative",
  format: "standard",
  imageLink: "old",
  storagePaths: ["old/path"],
};
const files = [
  new File(["a"], "same.jpg", { type: "image/jpeg" }),
  new File(["b"], "same.jpg", { type: "image/jpeg" }),
];
const selection = (): PhotoSelection => ({
  photos: files.map((file, index) => ({ id: String(index), file })),
  coverImageId: "1",
  featuredImageId: "0",
});
beforeEach(() => {
  jest.clearAllMocks();
  (doc as jest.Mock).mockImplementation((_db, _name, id) => ({
    id: id || "stable-id",
  }));
  (setDoc as jest.Mock).mockResolvedValue(undefined);
  (cleanupUploads as jest.Mock).mockResolvedValue([]);
  (uploadPublicImage as jest.Mock).mockImplementation(async (file) => ({
    imageLink: file === files[0] ? "display-a" : "display-b",
    thumbLink: "thumb",
    smallLink: "small",
    imageWidth: 720,
    imageHeight: 900,
    storagePaths: [file === files[0] ? "new/a" : "new/b"],
  }));
});
test("multiple uploads save one work with cover projection and a separate featured choice", async () => {
  const { result } = renderHook(() => useArtworkEntry());
  await act(async () => {
    await result.current.save(data, selection());
  });
  expect(uploadPublicImage).toHaveBeenCalledTimes(2);
  expect(setDoc).toHaveBeenCalledTimes(1);
  const [target, payload] = (setDoc as jest.Mock).mock.calls[0];
  expect(target.id).toBe("stable-id");
  expect(payload.imageLink).toBe("display-b");
  expect(payload.coverImageId).toBe("1");
  expect(payload.featuredImageId).toBe("0");
  expect(payload.images).toHaveLength(2);
  expect(payload.images[0].imageLink).toBe("display-a");
  expect(payload.storagePaths).toEqual(["old/path", "new/a", "new/b"]);
  expect(JSON.stringify(payload)).not.toContain("same.jpg");
});
test("lost database response retries without reuploading or generating a second work", async () => {
  (setDoc as jest.Mock).mockRejectedValueOnce(new Error("lost response"));
  const { result } = renderHook(() => useArtworkEntry());
  const photos = selection();
  await act(async () => {
    await expect(result.current.save(data, photos)).rejects.toThrow(
      "lost response",
    );
  });
  await act(async () => {
    await result.current.save(data, photos);
  });
  expect(uploadPublicImage).toHaveBeenCalledTimes(2);
  expect((setDoc as jest.Mock).mock.calls.map((call) => call[0].id)).toEqual([
    "stable-id",
    "stable-id",
  ]);
  expect(cleanupUploads).not.toHaveBeenCalled();
});
test("retry after a later upload fails retains completed images", async () => {
  (uploadPublicImage as jest.Mock)
    .mockResolvedValueOnce({ imageLink: "a", storagePaths: ["a"] })
    .mockRejectedValueOnce(new Error("upload failed"));
  const { result } = renderHook(() => useArtworkEntry());
  const photos = selection();
  await act(async () => {
    await expect(result.current.save(data, photos, "existing")).rejects.toThrow(
      "upload failed",
    );
  });
  expect(setDoc).not.toHaveBeenCalled();
  await act(async () => {
    await result.current.save(data, photos, "existing");
  });
  expect(uploadPublicImage).toHaveBeenCalledTimes(3);
  expect((setDoc as jest.Mock).mock.calls[0][1].images[0].imageLink).toBe("a");
});
test("permission rejection cleans new uploads but preserves old objects", async () => {
  (setDoc as jest.Mock).mockRejectedValueOnce({
    code: "permission-denied",
    message: "denied",
  });
  const { result } = renderHook(() => useArtworkEntry());
  await act(async () => {
    await expect(
      result.current.save(data, selection(), "existing"),
    ).rejects.toThrow("denied");
  });
  expect(cleanupUploads).toHaveBeenCalledWith(["new/a", "new/b"]);
  expect(result.current.busy).toBe(false);
});
test("metadata-only edit preserves the original photo without any upload", async () => {
  const { result } = renderHook(() => useArtworkEntry());
  await act(async () => {
    await result.current.save(data, createPhotoSelection(data), "existing");
  });
  expect(uploadPublicImage).not.toHaveBeenCalled();
  expect((setDoc as jest.Mock).mock.calls[0][1]).toEqual(
    expect.objectContaining({
      imageLink: "old",
      images: [expect.objectContaining({ id: "legacy", imageLink: "old" })],
      coverImageId: "legacy",
      featuredImageId: "legacy",
    }),
  );
});
test("empty image selections and invalid categories cannot write to Firebase", async () => {
  const { result } = renderHook(() => useArtworkEntry());
  await act(async () => {
    await expect(
      result.current.save(data, {
        photos: [],
        coverImageId: "",
        featuredImageId: "",
      }),
    ).rejects.toThrow("at least one");
    await expect(
      result.current.save({ ...data, categoryKey: "invented" }, selection()),
    ).rejects.toThrow("Choose a category");
  });
  expect(setDoc).not.toHaveBeenCalled();
  expect(uploadPublicImage).not.toHaveBeenCalled();
});

test("a partially cleaned rejected upload is regenerated on retry", async () => {
  (setDoc as jest.Mock).mockRejectedValueOnce({
    code: "permission-denied",
    message: "denied",
  });
  (cleanupUploads as jest.Mock).mockResolvedValueOnce(["new/a"]);
  const { result } = renderHook(() => useArtworkEntry());
  const photos = selection();
  await act(async () => {
    await expect(result.current.save(data, photos, "existing")).rejects.toThrow(
      "Some uploaded files",
    );
  });
  await act(async () => {
    await result.current.save(data, photos, "existing");
  });
  expect(uploadPublicImage).toHaveBeenCalledTimes(4);
});
