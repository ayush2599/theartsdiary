import React from "react";
import { render, screen, within, fireEvent } from "@testing-library/react";
import ArtworkDetail from "./ArtworkDetail";
import { myWork } from "../../interface/myWork";
const work = {
  id: "work",
  title: "Example",
  category: "Anime & Manga",
  categoryKey: "anime-manga",
  year: 2024,
  mediums: ["graphite", "digital"],
  style: "illustrative",
  format: "sketchbook-page",
  size: "A5",
  location: "Kathmandu",
  sketchDate: "2024-10-03",
  description: "First<br>Second",
  story: "My story",
  imageLink: "legacy",
  thumbLink: "legacy-thumb",
  instaPostLink: "https://www.instagram.com/p/example",
  images: [
    { id: "a", imageLink: "display-a", thumbLink: "thumb-a" },
    { id: "b", imageLink: "display-b", thumbLink: "thumb-b" },
  ],
  coverImageId: "b",
  featuredImageId: "a",
} as myWork;
test("groups all photos in a viewer with the cover selected and formatted facts", () => {
  render(<ArtworkDetail work={work} />);
  const collection = screen.getByLabelText("Artwork image collection"),
    images = within(collection).getAllByRole("img");
  expect(images).toHaveLength(1);
  expect(images[0]).toHaveAttribute("src", "display-b");
  expect(
    within(collection).getByRole("button", { name: "View image 1 of Example" }),
  ).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(
    within(collection).getByRole("button", { name: "View image 2 of Example" }),
  );
  expect(within(collection).getByRole("img")).toHaveAttribute(
    "src",
    "display-a",
  );
  expect(
    within(collection).getByText("Image 2", { exact: false }),
  ).toHaveTextContent("Image 2 of 2");
  for (const text of [
    "Graphite + Digital",
    "Anime & Manga",
    "Illustrative",
    "Sketchbook Page",
    "A5",
    "Kathmandu",
    "3 October 2024",
    "My story",
  ])
    expect(screen.getByText(text)).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: /View on Instagram/ }),
  ).toHaveAttribute("rel", "noopener noreferrer");
});
test("hides empty or unspecified fields and handles legacy image-only work", () => {
  render(
    <ArtworkDetail
      work={
        {
          title: "Legacy",
          imageLink: "legacy",
          category: "Uncategorized",
          style: "unspecified",
          format: "unspecified",
          mediums: ["unspecified"],
          instaPostLink: "https://example.com/not-instagram",
        } as myWork
      }
    />,
  );
  expect(screen.getAllByRole("img")).toHaveLength(1);
  expect(screen.queryByText("About this artwork")).not.toBeInTheDocument();
  expect(screen.queryByText("Description")).not.toBeInTheDocument();
  expect(screen.queryByText("The story behind it")).not.toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

test("merged works preserve unique Instagram links while rejecting unsafe or duplicate links", () => {
  render(
    <ArtworkDetail
      work={{
        ...work,
        instagramLinks: [
          work.instaPostLink,
          "https://www.instagram.com/p/related",
          "https://example.com/invalid",
        ],
      }}
    />,
  );
  expect(screen.getAllByRole("link")).toHaveLength(2);
  expect(
    screen.getByRole("link", { name: /Related Instagram post 2/ }),
  ).toHaveAttribute("href", "https://www.instagram.com/p/related");
});

test("opening another work resets the viewer to its own cover", () => {
  const { rerender } = render(<ArtworkDetail work={work} />);
  fireEvent.click(
    screen.getByRole("button", { name: "View image 2 of Example" }),
  );
  expect(screen.getByRole("img")).toHaveAttribute("src", "display-a");
  rerender(
    <ArtworkDetail
      work={{ ...work, id: "another", title: "Another", coverImageId: "a" }}
    />,
  );
  expect(screen.getByRole("img")).toHaveAttribute("src", "display-a");
  expect(
    screen.getByRole("button", { name: "View image 1 of Another" }),
  ).toHaveAttribute("aria-pressed", "true");
});
