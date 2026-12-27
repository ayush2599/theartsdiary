import React from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import NewWork from "./NewWork";
import { getDoc } from "firebase/firestore";
import { useArtworkEntry } from "../../hooks/useArtworkEntry";
import { taxonomy } from "../../lib/taxonomy";
jest.mock("../../firebase", () => ({ db: {} }));
jest.mock("firebase/firestore", () => ({ doc: jest.fn(), getDoc: jest.fn() }));
jest.mock("../../hooks/useArtworkEntry", () => ({
  useArtworkEntry: jest.fn(),
}));
const save = jest.fn().mockResolvedValue("Saved");
beforeEach(() => {
  jest.clearAllMocks();
  (useArtworkEntry as jest.Mock).mockReturnValue({
    save,
    busy: false,
    progress: 0,
  });
});
const mount = (url = "/new") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/new" element={<NewWork />} />
        <Route path="/edit/:id" element={<NewWork />} />
      </Routes>
    </MemoryRouter>,
  );
test("add form uses the shared predefined category, style, format and year dropdowns", () => {
  mount();
  for (const [label, count] of [
    ["Category / Collection", taxonomy.categories.length + 1],
    ["Style / Technique", taxonomy.styles.length],
    ["Format", taxonomy.formats.length],
  ] as const) {
    const select = screen.getByLabelText(label);
    expect(select.tagName).toBe("SELECT");
    expect(within(select).getAllByRole("option")).toHaveLength(count);
  }
  expect(screen.getByLabelText("Year").tagName).toBe("SELECT");
  expect(screen.getByLabelText("Medium / Materials")).toHaveAttribute(
    "role",
    "combobox",
  );
  fireEvent.keyDown(screen.getByLabelText("Medium / Materials"), {
    key: "ArrowDown",
  });
  expect(screen.getByText("Graphite")).toBeInTheDocument();
});
test("edit infers existing metadata and saves new dropdown choices without replacing the image", async () => {
  (getDoc as jest.Mock).mockResolvedValue({
    exists: () => true,
    data: () => ({
      title: "Existing",
      description: "Description",
      category: "Hyper-Realistic Graphite",
      year: "2024",
      imageLink: "original.jpg",
      story: "Retained",
    }),
  });
  mount("/edit/abc");
  await screen.findByDisplayValue("Existing");
  expect(screen.getByLabelText("Category / Collection")).toHaveValue(
    "uncategorized",
  );
  expect(screen.getByLabelText("Style / Technique")).toHaveValue(
    "hyperrealism",
  );
  expect(screen.getByText("Graphite")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Category / Collection"), {
    target: { value: "portraits" },
  });
  fireEvent.change(screen.getByLabelText("Format"), {
    target: { value: "miniature" },
  });
  fireEvent.submit(screen.getByRole("form", { name: "Artwork details" }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        category: "Portraits",
        categoryKey: "portraits",
        mediums: ["graphite"],
        style: "hyperrealism",
        format: "miniature",
        imageLink: "original.jpg",
        story: "Retained",
        legacyCategory: "Hyper-Realistic Graphite",
      }),
      expect.objectContaining({
        photos: [
          expect.objectContaining({
            id: "legacy",
            image: expect.objectContaining({ imageLink: "original.jpg" }),
          }),
        ],
        coverImageId: "legacy",
        featuredImageId: "legacy",
      }),
      "abc",
    ),
  );
});
test("failed edit load disables save", async () => {
  (getDoc as jest.Mock).mockRejectedValue(new Error("offline"));
  mount("/edit/abc");
  await screen.findByRole("alert");
  expect(screen.getByLabelText("Title")).toBeDisabled();
  fireEvent.submit(screen.getByRole("form", { name: "Artwork details" }));
  expect(save).not.toHaveBeenCalled();
});
