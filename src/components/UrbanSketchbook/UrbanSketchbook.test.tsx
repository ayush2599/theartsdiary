import React from "react";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import UrbanSketchbook from "./UrbanSketchbook";
import { getUrbanShowcase } from "../../lib/gallery";
jest.mock("../../lib/gallery", () => ({ getUrbanShowcase: jest.fn() }));
const works = Array.from({ length: 12 }, (_, i) => ({
  id: String(i),
  title: "Artwork " + i,
  imageLink: "display-" + i,
  thumbLink: "thumb-" + i,
  category: "Urban Sketches",
  year: 2026,
}));
beforeEach(() => {
  jest.clearAllMocks();
  (getUrbanShowcase as jest.Mock).mockResolvedValue({ works, preview: true });
});
const mount = () =>
  render(
    <MemoryRouter>
      <UrbanSketchbook />
    </MemoryRouter>,
  );
test("shows two fixed image strips around the static feature without playback controls", async () => {
  mount();
  await screen.findByText("A preview from the wider collection");
  expect(screen.getAllByRole("link", { name: /Explore Artwork/ })).toHaveLength(
    8,
  );
  expect(
    within(screen.getByRole("link", { name: "View Artwork 6" })).getByAltText(
      "Artwork 6",
    ),
  ).toHaveAttribute("src", "display-6");
  expect(
    screen.queryByRole("button", { name: /slides/i }),
  ).not.toBeInTheDocument();
});
test("real sketches replace preview work automatically", async () => {
  (getUrbanShowcase as jest.Mock).mockResolvedValue({ works, preview: false });
  mount();
  await screen.findByText("Pages from the sketchbook");
  expect(
    screen.queryByText("A preview from the wider collection"),
  ).not.toBeInTheDocument();
  expect(
    screen
      .getAllByRole("link", { name: /Explore Artwork/ })
      .every(
        (el) => el.getAttribute("href") === "/works?category=urban-sketches",
      ),
  ).toBe(true);
});
test("small collections still render the feature and image strips", async () => {
  (getUrbanShowcase as jest.Mock).mockResolvedValue({
    works: works.slice(0, 1),
    preview: false,
  });
  mount();
  await screen.findByText("Pages from the sketchbook");
  expect(screen.getAllByRole("img", { name: "Artwork 0" })).toHaveLength(3);
});

test("urban curation uses the selected featured photo, independently from the gallery cover", async () => {
  (getUrbanShowcase as jest.Mock).mockResolvedValue({
    works: [
      {
        ...works[0],
        images: [
          { id: "cover", imageLink: "cover-display", thumbLink: "cover-thumb" },
          {
            id: "featured",
            imageLink: "featured-display",
            thumbLink: "featured-thumb",
          },
        ],
        coverImageId: "cover",
        featuredImageId: "featured",
      },
    ],
    preview: false,
  });
  mount();
  await screen.findByText("Pages from the sketchbook");
  expect(
    within(screen.getByRole("link", { name: "View Artwork 0" })).getByRole(
      "img",
    ),
  ).toHaveAttribute("src", "featured-display");
  expect(
    screen
      .getAllByRole("img")
      .every((image) => image.getAttribute("src")?.startsWith("featured-")),
  ).toBe(true);
});
