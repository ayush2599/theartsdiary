import {
  readingSequence,
  contain,
  leafPoint,
  oldestFirst,
  orientation,
} from "./bookMath";
import { myWork } from "../../interface/myWork";
test("a portrait, landscape or square is given a stable book orientation", () => {
  expect(orientation(900, 1400)).toBe("portrait");
  expect(orientation(1400, 900)).toBe("landscape");
  expect(orientation(1000, 1000)).toBe("portrait");
});
test("art fits inside either page orientation without cropping or stretching", () => {
  [
    [1600, 900, 900, 1200],
    [900, 1600, 1200, 900],
    [1000, 1000, 800, 1000],
  ].forEach(([w, h, bw, bh]) => {
    const size = contain(w, h, bw, bh);
    expect(size.width).toBeLessThanOrEqual(bw);
    expect(size.height).toBeLessThanOrEqual(bh);
    expect(size.width / size.height).toBeCloseTo(w / h);
  });
});
test("chronology is oldest first with deterministic ties and does not mutate grid order", () => {
  const works = [
    { id: "z", year: 2024 },
    { id: "b", year: 2018 },
    { id: "a", year: 2018 },
  ] as myWork[];
  expect(oldestFirst(works).map((w) => w.id)).toEqual(["a", "b", "z"]);
  expect(works[0].id).toBe("z");
});
test("the turn stays bound at the spine, lifts in the middle, and lands flat on either side", () => {
  expect(leafPoint(0, 0.5, 0)).toEqual({ x: 0, y: 0, z: 0.095 });
  expect(leafPoint(0, 0.5, 0.5).x).toBe(0);
  expect(leafPoint(1, 0.5, 0.5).z).toBeGreaterThan(2.9);
  expect(leafPoint(1, 0.5, 0).x).toBeCloseTo(3);
  expect(leafPoint(1, 0.5, 1).x).toBeCloseTo(-3);
  expect(leafPoint(1, 0.5, 1).z).toBeCloseTo(0.095);
});

test("newest reading reverses the complete chronology without mutating its source", () => {
  const works = [
    { id: "a", year: 2018 },
    { id: "b", year: 2024 },
  ] as myWork[];
  expect(readingSequence(works, "newest").map((w) => w.id)).toEqual(["b", "a"]);
  expect(works[0].id).toBe("a");
});
