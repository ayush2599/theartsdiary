import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ArtworkViewer from "./ArtworkViewer";
const images = [
  { id: "a", imageLink: "full-a", thumbLink: "thumb-a", smallLink: "small-a" },
  { id: "b", imageLink: "full-b", thumbLink: "thumb-b", smallLink: "small-b" },
];
test("one full image is mounted at a time and thumbnail choices remain available", () => {
  render(<ArtworkViewer images={images} title="Study" />);
  expect(screen.getAllByRole("img")).toHaveLength(1);
  expect(screen.getByRole("img")).toHaveAttribute("src", "full-a");
  fireEvent.click(
    screen.getByRole("button", { name: "View image 2 of Study" }),
  );
  expect(screen.getByRole("img")).toHaveAttribute("src", "full-b");
  expect(
    screen.getByRole("button", { name: "View image 2 of Study" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    screen.getByRole("button", { name: "View image 1 of Study" }),
  ).toHaveAttribute("aria-pressed", "false");
});
test("manual arrows and keyboard navigation wrap without autoplay", () => {
  render(<ArtworkViewer images={images} title="Study" />);
  const next = screen.getByRole("button", { name: "Next image" });
  fireEvent.click(next);
  expect(screen.getByRole("img")).toHaveAttribute("src", "full-b");
  fireEvent.click(next);
  expect(screen.getByRole("img")).toHaveAttribute("src", "full-a");
  fireEvent.click(screen.getByRole("button", { name: "Previous image" }));
  expect(screen.getByRole("img")).toHaveAttribute("src", "full-b");
  fireEvent.keyDown(next, { key: "Home" });
  expect(screen.getByRole("img")).toHaveAttribute("src", "full-a");
  fireEvent.keyDown(next, { key: "End" });
  expect(screen.getByRole("img")).toHaveAttribute("src", "full-b");
  fireEvent.keyDown(next, { key: "ArrowRight" });
  expect(screen.getByRole("img")).toHaveAttribute("src", "full-a");
  fireEvent.keyDown(next, { key: "ArrowLeft" });
  expect(screen.getByRole("img")).toHaveAttribute("src", "full-b");
});
test("single-image work has no unnecessary navigation controls", () => {
  render(<ArtworkViewer images={[images[0]]} title="Study" />);
  expect(screen.getByRole("img")).toHaveAttribute("src", "full-a");
  expect(
    screen.queryByRole("button", { name: "Next image" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Open Study full screen" }),
  ).toBeInTheDocument();
});
