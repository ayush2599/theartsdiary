import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ArtworkImage from "./ArtworkImage";
test("uses responsive thumbnails and reserves dimensions", () => {
  render(
    <ArtworkImage
      image={{
        imageLink: "display.webp",
        thumbLink: "thumb.webp",
        smallLink: "small.webp",
        imageWidth: 900,
        imageHeight: 600,
      }}
      alt="Sketch"
    />,
  );
  const image = screen.getByAltText("Sketch");
  expect(image).toHaveAttribute("src", "thumb.webp");
  expect(image).toHaveAttribute("srcset", "small.webp 360w, thumb.webp 720w");
  expect(image).toHaveAttribute("loading", "lazy");
  expect(image).toHaveAttribute("width", "900");
});
test("loads display version only when requested", () => {
  render(
    <ArtworkImage
      image={{ imageLink: "display.webp", thumbLink: "thumb.webp" }}
      full
      alt="Detail"
    />,
  );
  expect(screen.getByAltText("Detail")).toHaveAttribute("src", "display.webp");
  expect(screen.getByAltText("Detail")).not.toHaveAttribute("srcset");
});
test("falls back from missing thumbnail and supports retry after image failure", () => {
  render(
    <ArtworkImage
      image={{ imageLink: "display.webp", thumbLink: "thumb.webp" }}
      alt="Sketch"
    />,
  );
  fireEvent.error(screen.getByAltText("Sketch"));
  expect(screen.getByAltText("Sketch")).toHaveAttribute("src", "display.webp");
  fireEvent.error(screen.getByAltText("Sketch"));
  expect(screen.getByRole("status")).toHaveTextContent("Image unavailable");
  fireEvent.click(screen.getByText("Retry image"));
  expect(screen.getByAltText("Sketch")).toHaveAttribute("src", "thumb.webp");
});

test("already cached images are marked loaded without waiting for another load event", () => {
  const complete = jest
    .spyOn(HTMLImageElement.prototype, "complete", "get")
    .mockReturnValue(true);
  const width = jest
    .spyOn(HTMLImageElement.prototype, "naturalWidth", "get")
    .mockReturnValue(720);
  render(
    <ArtworkImage image={{ imageLink: "cached.webp" }} alt="Cached artwork" />,
  );
  expect(screen.getByAltText("Cached artwork")).toHaveClass("is-loaded");
  complete.mockRestore();
  width.mockRestore();
});
test("changing an image source resets only that image and supports a fresh load", () => {
  const { rerender } = render(
    <ArtworkImage image={{ imageLink: "first.webp" }} alt="Artwork" />,
  );
  fireEvent.load(screen.getByAltText("Artwork"));
  expect(screen.getByAltText("Artwork")).toHaveClass("is-loaded");
  rerender(<ArtworkImage image={{ imageLink: "second.webp" }} alt="Artwork" />);
  expect(screen.getByAltText("Artwork")).toHaveAttribute("src", "second.webp");
  expect(screen.getByAltText("Artwork")).not.toHaveClass("is-loaded");
  fireEvent.load(screen.getByAltText("Artwork"));
  expect(screen.getByAltText("Artwork")).toHaveClass("is-loaded");
});
