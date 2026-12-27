import React, { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ArtworkPhotos from "./ArtworkPhotos";
import { PhotoSelection } from "../../lib/artworkImages";
const initial: PhotoSelection = {
  photos: [
    { id: "a", image: { id: "a", imageLink: "a", thumbLink: "thumb-a" } },
    { id: "b", image: { id: "b", imageLink: "b", thumbLink: "thumb-b" } },
  ],
  coverImageId: "a",
  featuredImageId: "a",
};
function Editor() {
  const [selection, setSelection] = useState(initial);
  return (
    <ArtworkPhotos
      selection={selection}
      onChange={setSelection}
      disabled={false}
    />
  );
}
beforeEach(() => {
  Object.defineProperty(global, "crypto", {
    configurable: true,
    value: {
      randomUUID: jest.fn().mockReturnValueOnce("c").mockReturnValueOnce("d"),
    },
  });
  URL.createObjectURL = jest.fn(() => "blob:preview");
  URL.revokeObjectURL = jest.fn();
});
test("cover and featured choices remain single selections and can differ", () => {
  render(<Editor />);
  fireEvent.click(screen.getByLabelText("Gallery cover image 2"));
  expect(screen.getByLabelText("Gallery cover image 2")).toBeChecked();
  expect(screen.getByLabelText("Gallery cover image 1")).not.toBeChecked();
  expect(screen.getByLabelText("Featured image 1")).toBeChecked();
  fireEvent.click(screen.getByLabelText("Featured image 2"));
  expect(screen.getByLabelText("Featured image 1")).not.toBeChecked();
  expect(screen.getByLabelText("Featured image 2")).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Remove image 2" }));
  expect(screen.getByLabelText("Gallery cover image 1")).toBeChecked();
  expect(screen.getByLabelText("Featured image 1")).toBeChecked();
});
test("adds multiple files and releases previews on removal", () => {
  render(<Editor />);
  const files = [
    new File(["a"], "a.jpg", { type: "image/jpeg" }),
    new File(["b"], "b.png", { type: "image/png" }),
  ];
  fireEvent.change(screen.getByLabelText("Artwork images"), {
    target: { files },
  });
  expect(screen.getAllByRole("img")).toHaveLength(4);
  expect(URL.createObjectURL).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "Remove image 3" }));
  expect(URL.revokeObjectURL).toHaveBeenCalled();
  expect(screen.getAllByRole("img")).toHaveLength(3);
});
test("rejects unsupported files without disturbing the existing work", () => {
  render(<Editor />);
  fireEvent.change(screen.getByLabelText("Artwork images"), {
    target: { files: [new File(["x"], "bad.svg", { type: "image/svg+xml" })] },
  });
  expect(screen.getByRole("alert")).toHaveTextContent("JPEG, PNG or WebP");
  expect(screen.getAllByRole("img")).toHaveLength(2);
});
