import { cached, clearPublicCache } from "./cache";
beforeEach(clearPublicCache);
test("deduplicates concurrent requests and navigation reads", async () => {
  const load = jest.fn(async () => 42);
  const [a, b] = await Promise.all([
    cached("works", load),
    cached("works", load),
  ]);
  expect([a, b]).toEqual([42, 42]);
  await cached("works", load);
  expect(load).toHaveBeenCalledTimes(1);
});
test("failed requests can be retried", async () => {
  const load = jest
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(1);
  await expect(cached("works", load)).rejects.toThrow();
  expect(await cached("works", load)).toBe(1);
});
test("expiry and invalidation fetch fresh results", async () => {
  let now = 100;
  const clock = jest.spyOn(Date, "now").mockImplementation(() => now);
  const load = jest.fn(async () => 1);
  await cached("works", load, 10);
  now = 111;
  await cached("works", load, 10);
  clearPublicCache();
  await cached("works", load);
  expect(load).toHaveBeenCalledTimes(3);
  clock.mockRestore();
});
