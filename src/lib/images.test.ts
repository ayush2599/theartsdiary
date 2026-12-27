import {
  uploadPublicImage,
  uploadReferences,
  cleanupUploads,
  uniqueImagePath,
  PUBLIC_CACHE,
  PRIVATE_CACHE,
} from "./images";
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from "firebase/storage";
jest.mock("../firebase", () => ({ storage: {} }));
jest.mock("firebase/storage", () => ({
  ref: jest.fn((_s, path) => ({ fullPath: path })),
  uploadBytesResumable: jest.fn(),
  getDownloadURL: jest.fn(),
  deleteObject: jest.fn(),
}));
beforeEach(() => {
  jest.clearAllMocks();
  (ref as jest.Mock).mockImplementation((_s, path) => ({ fullPath: path }));
  Object.defineProperty(global, "crypto", {
    value: {
      randomUUID: jest
        .fn()
        .mockReturnValueOnce("one")
        .mockReturnValueOnce("two")
        .mockReturnValue("three"),
    },
    configurable: true,
  });
  (global as any).createImageBitmap = jest.fn(async () => ({
    width: 2400,
    height: 1600,
    close: jest.fn(),
  }));
  jest
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue({ drawImage: jest.fn() } as any);
  jest
    .spyOn(HTMLCanvasElement.prototype, "toBlob")
    .mockImplementation((callback) =>
      callback(new Blob(["compressed"], { type: "image/webp" })),
    );
  (deleteObject as jest.Mock).mockResolvedValue(undefined);
  (getDownloadURL as jest.Mock).mockImplementation(
    async (ref) => "https://example.test/" + ref.fullPath,
  );
  (uploadBytesResumable as jest.Mock).mockImplementation((ref) => ({
    snapshot: { ref },
    on: (_event: any, next: any, _error: any, done: any) => {
      next({ bytesTransferred: 100, totalBytes: 100 });
      done();
    },
  }));
});
afterEach(() => jest.restoreAllMocks());
test("same filenames use different object paths", () => {
  expect(uniqueImagePath("images", "same.jpg")).not.toBe(
    uniqueImagePath("images", "same.jpg"),
  );
});
test("generates public variants with immutable cache metadata", async () => {
  const progress = jest.fn();
  const result = await uploadPublicImage(
    new File(["x"], "same.jpg", { type: "image/jpeg" }),
    "images/art",
    progress,
  );
  expect(result.storagePaths).toHaveLength(4);
  expect(result.imageWidth).toBe(1800);
  expect(result.imageHeight).toBe(1200);
  expect(progress).toHaveBeenLastCalledWith(100);
  expect(
    (uploadBytesResumable as jest.Mock).mock.calls.every(
      (call) => call[2].cacheControl === PUBLIC_CACHE,
    ),
  ).toBe(true);
});
test("cleans up all attempted variants after partial upload failure", async () => {
  (getDownloadURL as jest.Mock).mockRejectedValueOnce(new Error("offline"));
  await expect(
    uploadPublicImage(
      new File(["x"], "same.jpg", { type: "image/jpeg" }),
      "images/art",
      jest.fn(),
    ),
  ).rejects.toThrow("offline");
  expect(deleteObject).toHaveBeenCalledTimes(1);
});
test("private reference uploads never use public cache headers", async () => {
  const result = await uploadReferences(
    [new File(["x"], "same.jpg", { type: "image/jpeg" })],
    "orders/images/id",
    jest.fn(),
  );
  expect(result.urls).toHaveLength(1);
  expect(
    (uploadBytesResumable as jest.Mock).mock.calls[0][2].cacheControl,
  ).toBe(PRIVATE_CACHE);
});
test("cleanup reports failed deletions for follow-up", async () => {
  (deleteObject as jest.Mock).mockRejectedValueOnce(new Error("denied"));
  expect(await cleanupUploads(["one", "two"])).toEqual(["one"]);
});
