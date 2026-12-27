import {
  createPhotoSelection,
  getArtworkImage,
  getArtworkImages,
  removePhoto,
  validatePhotoSelection,
  MAX_WORK_IMAGES,
} from "./artworkImages";
const work = {
  imageLink: "legacy",
  thumbLink: "legacy-thumb",
  images: [
    { id: "a", imageLink: "display-a", thumbLink: "thumb-a" },
    { id: "b", imageLink: "display-b", thumbLink: "thumb-b" },
  ],
  coverImageId: "b",
  featuredImageId: "a",
};
test("cover and featured image are independent and keep legacy work data intact", () => {
  expect(getArtworkImage(work).imageLink).toBe("display-b");
  expect(getArtworkImage(work, "featured").imageLink).toBe("display-a");
  expect(
    getArtworkImage({ ...work, featuredImageId: "missing" }, "featured").id,
  ).toBe("b");
  expect(work.imageLink).toBe("legacy");
});
test("legacy work needs no migration to edit or display", () => {
  const legacy = { imageLink: "old", thumbLink: "thumb", imageWidth: 600 };
  const selection = createPhotoSelection(legacy);
  expect(selection.photos).toHaveLength(1);
  expect(selection.coverImageId).toBe("legacy");
  expect(selection.featuredImageId).toBe("legacy");
  expect(getArtworkImages(legacy)[0]).toEqual({ ...legacy, id: "legacy" });
  expect(() => validatePhotoSelection(selection)).not.toThrow();
});
test("removing selected images consistently selects a remaining image", () => {
  const selection = createPhotoSelection(work);
  const remaining = removePhoto(selection, "b");
  expect(remaining.coverImageId).toBe("a");
  expect(remaining.featuredImageId).toBe("a");
  expect(removePhoto(remaining, "a")).toEqual({
    photos: [],
    coverImageId: "",
    featuredImageId: "",
  });
  expect(selection.photos).toHaveLength(2);
});
test("invalid or excessive selections cannot be saved", () => {
  const selection = createPhotoSelection(work);
  for (const change of [
    { photos: [] },
    { coverImageId: "missing" },
    { featuredImageId: "missing" },
    { photos: [selection.photos[0], selection.photos[0]] },
    { photos: [{ id: "empty" }] },
    {
      photos: Array.from({ length: MAX_WORK_IMAGES + 1 }, (_, i) => ({
        id: String(i),
        image: { id: String(i), imageLink: "x" },
      })),
    },
  ])
    expect(() => validatePhotoSelection({ ...selection, ...change })).toThrow();
});
