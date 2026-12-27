import { renderHook, act } from "@testing-library/react";
import { useImageEntry } from "./useImageEntry";
import { setDoc, doc } from "firebase/firestore";
import { uploadPublicImage, cleanupUploads } from "../lib/images";
jest.mock("../firebase", () => ({ db: {} }));
jest.mock("../lib/images", () => ({
  uploadPublicImage: jest.fn(),
  cleanupUploads: jest.fn(),
}));
jest.mock("../lib/gallery", () => ({
  rebuildCatalog: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("firebase/firestore", () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  setDoc: jest.fn(),
}));
beforeEach(() => {
  jest.clearAllMocks();
  (doc as jest.Mock).mockImplementation((_db, _name, id) => ({
    id: id || "stable-new-id",
  }));
  (setDoc as jest.Mock).mockResolvedValue(undefined);
  (uploadPublicImage as jest.Mock).mockResolvedValue({
    imageLink: "display",
    thumbLink: "thumb",
    storagePaths: ["new/path"],
  });
  (cleanupUploads as jest.Mock).mockResolvedValue([]);
});
test("retry after uncertain database failure reuses the document and uploads", async () => {
  const { result } = renderHook(() =>
    useImageEntry("testimonials", "testimonialImages"),
  );
  const file = new File(["x"], "same.jpg", { type: "image/jpeg" });
  (setDoc as jest.Mock).mockRejectedValueOnce(
    new Error("network response lost"),
  );
  await act(async () => {
    await expect(
      result.current.save({ imageLink: "" }, file),
    ).rejects.toThrow();
  });
  await act(async () => {
    await result.current.save({ imageLink: "" }, file);
  });
  expect(uploadPublicImage).toHaveBeenCalledTimes(1);
  expect((setDoc as jest.Mock).mock.calls[0][0].id).toBe(
    (setDoc as jest.Mock).mock.calls[1][0].id,
  );
  expect(cleanupUploads).not.toHaveBeenCalled();
});
test("definitively rejected save cleans up only newly uploaded objects", async () => {
  const { result } = renderHook(() =>
    useImageEntry("testimonials", "testimonialImages"),
  );
  (setDoc as jest.Mock).mockRejectedValueOnce({
    code: "permission-denied",
    message: "denied",
  });
  await act(async () => {
    await expect(
      result.current.save(
        { imageLink: "old" },
        new File(["x"], "x.jpg", { type: "image/jpeg" }),
        "existing",
      ),
    ).rejects.toThrow("denied");
  });
  expect(cleanupUploads).toHaveBeenCalledWith(["new/path"]);
  expect(result.current.busy).toBe(false);
});
test("blocks a second save while an upload is in progress", async () => {
  let finish: any;
  (uploadPublicImage as jest.Mock).mockReturnValue(
    new Promise((r) => (finish = r)),
  );
  const { result } = renderHook(() =>
    useImageEntry("testimonials", "testimonialImages"),
  );
  let first: Promise<any>;
  await act(async () => {
    first = result.current.save(
      { imageLink: "" },
      new File(["x"], "x.jpg", { type: "image/jpeg" }),
    );
  });
  await act(async () => {
    await expect(
      result.current.save({ imageLink: "old" }, null),
    ).rejects.toThrow("already in progress");
    finish({ imageLink: "new", storagePaths: [] });
    await first;
  });
  expect(setDoc).toHaveBeenCalledTimes(1);
});

test("artwork save enforces dropdown values and preserves existing image links", async () => {
  const { result } = renderHook(() => useImageEntry("myWorks", "images"));
  await act(async () => {
    await result.current.save(
      {
        title: "Existing",
        year: "2024",
        categoryKey: "portraits",
        mediums: ["graphite", "digital"],
        style: "hyperrealism",
        format: "miniature",
        imageLink: "display",
        thumbLink: "thumb",
      },
      null,
      "existing",
    );
  });
  expect(setDoc).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      year: 2024,
      category: "Portraits",
      medium: "Graphite + Digital",
      mediums: ["graphite", "digital"],
      imageLink: "display",
      thumbLink: "thumb",
      taxonomyVersion: 2,
    }),
    expect.anything(),
  );
  expect(uploadPublicImage).not.toHaveBeenCalled();
});
test("invented artwork dropdown values are rejected before database write", async () => {
  const { result } = renderHook(() => useImageEntry("myWorks", "images"));
  await act(async () => {
    await expect(
      result.current.save(
        {
          year: 2024,
          categoryKey: "invented",
          mediums: ["graphite"],
          style: "realism",
          format: "standard",
          imageLink: "old",
        },
        null,
        "existing",
      ),
    ).rejects.toThrow("Choose a category");
  });
  expect(setDoc).not.toHaveBeenCalled();
  expect(uploadPublicImage).not.toHaveBeenCalled();
});
