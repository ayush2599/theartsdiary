import { myWork } from "../../interface/myWork";

export type Orientation = "portrait" | "landscape";
export function orientation(width: number, height: number): Orientation {
  return width > height * 1.05 ? "landscape" : "portrait";
}
export function oldestFirst(works: myWork[]): myWork[] {
  return [...works].sort(
    (a, b) =>
      Number(a.year || 0) - Number(b.year || 0) ||
      (a.sketchDate || "").localeCompare(b.sketchDate || "") ||
      String(a.id || a.title).localeCompare(String(b.id || b.title)),
  );
}
export function contain(
  width: number,
  height: number,
  boxWidth: number,
  boxHeight: number,
) {
  const ratio = Math.min(boxWidth / width, boxHeight / height);
  return { width: width * ratio, height: height * ratio };
}
export const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export function leafPoint(u: number, v: number, progress: number) {
  const angle =
    Math.PI * progress +
    Math.sin(Math.PI * progress) * 0.3 * Math.sin(u * Math.PI);
  return {
    x: u * 3 * Math.cos(angle),
    y:
      (v - 0.5) * 4.1 +
      Math.sin(Math.PI * progress) * Math.sin(u * Math.PI) * 0.045,
    z:
      0.095 +
      u * 3 * Math.sin(angle) +
      Math.sin(u * Math.PI) * Math.sin(progress * Math.PI) * 0.12,
  };
}

export type ReadingOrder = "oldest" | "newest";
export function readingSequence(works: myWork[], order: ReadingOrder) {
  const sequence = oldestFirst(works);
  return order === "newest" ? sequence.reverse() : sequence;
}
