import { FIT_VIEW, fitImage, clampView, zoomAt, pinchView } from "./imageZoom";
const viewport = { width: 800, height: 600 },
  image = { width: 600, height: 576 };
test("fit preserves portrait and landscape proportions inside the available area", () => {
  const portrait = fitImage({ width: 1200, height: 1800 }, viewport),
    landscape = fitImage({ width: 2400, height: 1200 }, viewport);
  expect(portrait.height).toBe(576);
  expect(portrait.width / portrait.height).toBeCloseTo(2 / 3);
  expect(landscape.width).toBeCloseTo(776);
  expect(landscape.width / landscape.height).toBeCloseTo(2);
  expect(fitImage({ width: 0, height: 0 }, viewport)).toEqual({
    width: 0,
    height: 0,
  });
});
test("zoom keeps the selected image coordinate under the pointer", () => {
  const point = { x: 40, y: -30 },
    next = zoomAt(FIT_VIEW, 2, point, image, viewport);
  expect(next).toEqual({ scale: 2, x: -40, y: 30 });
  expect((point.x - next.x) / next.scale).toBe(point.x);
  expect((point.y - next.y) / next.scale).toBe(point.y);
});
test("zoom limits and panning bounds keep the image reachable", () => {
  expect(
    clampView({ scale: 20, x: 99999, y: -99999 }, image, viewport),
  ).toEqual({ scale: 8, x: 2000, y: -2004 });
  expect(clampView({ scale: 0.1, x: 100, y: 100 }, image, viewport)).toEqual(
    FIT_VIEW,
  );
  expect(
    clampView({ scale: NaN, x: NaN, y: Infinity }, image, viewport),
  ).toEqual(FIT_VIEW);
});
test("pinch changes scale and follows the moving gesture center", () => {
  const next = pinchView(
    FIT_VIEW,
    { x: 20, y: 0 },
    { x: 50, y: 30 },
    100,
    200,
    image,
    viewport,
  );
  expect(next).toEqual({ scale: 2, x: 10, y: 30 });
  const out = pinchView(
    next,
    { x: 50, y: 30 },
    { x: 50, y: 30 },
    200,
    50,
    image,
    viewport,
  );
  expect(out).toEqual(FIT_VIEW);
  expect(
    pinchView(
      FIT_VIEW,
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      0,
      100,
      image,
      viewport,
    ),
  ).toBe(FIT_VIEW);
});
