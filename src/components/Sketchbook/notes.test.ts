import { studioNotes } from "./notes";
import { myWork } from "../../interface/myWork";
test("facing-page notes use current artwork facts and retain plain story content", () => {
  const notes = studioNotes({
    title: "A quiet corner",
    year: 2020,
    categoryKey: "urban-sketches",
    mediums: ["graphite", "pen-and-ink"],
    size: "A5",
    story: "Seen &amp; drawn<br>by hand.",
    description: "Other text",
  } as myWork);
  expect(notes.title).toBe("A quiet corner");
  expect(notes.year).toBe("2020");
  expect(notes.facts).toContainEqual(["Medium", "Graphite + Pen & Ink"]);
  expect(notes.facts).toContainEqual(["Dimensions", "A5"]);
  expect(notes.story).toBe("Seen & drawn by hand.");
});
test("missing and unspecified facts stay hidden; long descriptions are safely abbreviated", () => {
  const notes = studioNotes({
    title: "Study",
    year: 2018,
    categoryKey: "uncategorized",
    mediums: ["unspecified"],
    description: "<b>Long story</b> " + "Many marks. ".repeat(100),
  } as myWork);
  expect(notes.facts).toEqual([]);
  expect(notes.story.length).toBeLessThanOrEqual(260);
  expect(notes.story).not.toContain("<");
  expect(studioNotes().facts).toEqual([]);
});
