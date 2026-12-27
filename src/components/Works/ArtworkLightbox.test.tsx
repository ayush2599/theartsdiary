import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import ArtworkViewer from "./ArtworkViewer";
beforeEach(() => {
  const prototype = Object.getPrototypeOf(document.createElement("dialog"));
  Object.defineProperty(prototype, "showModal", {
    configurable: true,
    value: function () {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(prototype, "close", {
    configurable: true,
    value: function () {
      this.removeAttribute("open");
    },
  });
});
const images = [
  {
    id: "a",
    imageLink: "display-a",
    originalLink: "original-a",
    thumbLink: "thumb-a",
  },
  { id: "b", imageLink: "display-b", thumbLink: "thumb-b" },
];
const open = () => {
  render(<ArtworkViewer images={images} title="Study" />);
  const button = screen.getByRole("button", { name: "Open Study full screen" });
  button.focus();
  fireEvent.click(button);
  return {
    dialog: screen.getByRole("dialog", { name: "Full-screen image: Study" }),
    button,
  };
};
test("click opens the original image and closing restores focus to the viewer", () => {
  const { dialog, button } = open();
  expect(within(dialog).getByRole("img")).toHaveAttribute("src", "original-a");
  expect(
    within(dialog).getByRole("button", { name: "Close full-screen image" }),
  ).toHaveFocus();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Close full-screen image" }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(button).toHaveFocus();
});
test("zoom controls, reset and keyboard shortcuts stay within the full-screen layer", () => {
  const { dialog } = open();
  expect(
    within(dialog).getByRole("button", { name: "Zoom out" }),
  ).toBeDisabled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Zoom in" }));
  expect(within(dialog).getByLabelText("Zoom level")).toHaveTextContent("1.5×");
  fireEvent.keyDown(dialog, { key: "+" });
  expect(within(dialog).getByLabelText("Zoom level")).toHaveTextContent("2.3×");
  fireEvent.keyDown(dialog, { key: "0" });
  expect(within(dialog).getByLabelText("Zoom level")).toHaveTextContent("1.0×");
  fireEvent.click(within(dialog).getByRole("button", { name: "Zoom in" }));
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Reset zoom to fit" }),
  );
  expect(within(dialog).getByLabelText("Zoom level")).toHaveTextContent("1.0×");
});
test("next photo resets zoom and remains selected when returning to the detail", () => {
  const { dialog } = open();
  fireEvent.click(within(dialog).getByRole("button", { name: "Zoom in" }));
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Next full-screen image" }),
  );
  expect(within(dialog).getByLabelText("Zoom level")).toHaveTextContent("1.0×");
  expect(within(dialog).getByRole("img")).toHaveAttribute("src", "display-b");
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Close full-screen image" }),
  );
  expect(
    screen.getByRole("button", { name: "View image 2 of Study" }),
  ).toHaveAttribute("aria-pressed", "true");
});
test("original-image failure falls back to display and offers retry if both fail", () => {
  const { dialog } = open();
  fireEvent.error(within(dialog).getByRole("img"));
  expect(within(dialog).getByRole("img")).toHaveAttribute("src", "display-a");
  fireEvent.error(within(dialog).getByRole("img"));
  expect(within(dialog).getByText(/Image unavailable/)).toHaveTextContent(
    "Image unavailable",
  );
  fireEvent.click(within(dialog).getByRole("button", { name: "Retry image" }));
  expect(within(dialog).getByRole("img")).toHaveAttribute("src", "display-a");
});
test("native cancel closes only the full-screen viewer", () => {
  const { dialog } = open();
  fireEvent(dialog, new Event("cancel", { cancelable: true, bubbles: false }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Open Study full screen" }),
  ).toBeInTheDocument();
});
