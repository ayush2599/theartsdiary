import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import Works from "./Works";
import { getGalleryPage, getCatalog } from "../../lib/gallery";
jest.mock("../../lib/gallery", () => ({
  getGalleryPage: jest.fn(),
  getCatalog: jest.fn(),
}));
jest.mock("../Sketchbook/SketchbookCollection", () => ({
  __esModule: true,
  default: (props: any) => (
    <div data-testid="sketchbook-props">
      {JSON.stringify({
        category: props.category,
        order: props.order,
        year: props.year,
        medium: props.medium,
      })}
    </div>
  ),
}));
const work = (id: string) => ({
  id,
  title: "Sketch " + id,
  category: "Urban Sketches",
  year: 2026,
  imageLink: "display-" + id + ".webp",
  thumbLink: "thumb-" + id + ".webp",
});
beforeEach(() => {
  jest.clearAllMocks();
  window.scrollTo = jest.fn();
  (global as any).IntersectionObserver = class {
    observe() {}
    disconnect() {}
  };
  (getCatalog as jest.Mock).mockResolvedValue({
    ready: true,
    categories: ["urban-sketches", "portraits"],
    years: [2026, 2024],
  });
});
const mount = (url = "/works") =>
  render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[url]}>
        <Works />
      </MemoryRouter>
    </HelmetProvider>,
  );
test("loads a page, appends the next page and opens full image in modal", async () => {
  (getGalleryPage as jest.Mock)
    .mockResolvedValueOnce({
      works: [work("1")],
      cursor: { id: "1" },
      more: true,
    })
    .mockResolvedValueOnce({
      works: [work("2")],
      cursor: { id: "2" },
      more: false,
    });
  mount();
  await screen.findByText("Sketch 1");
  fireEvent.click(screen.getByText("Load more"));
  await screen.findByText("Sketch 2");
  expect(screen.getByText("Sketch 1")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "View Sketch 2" }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(
    screen
      .getAllByAltText("Sketch 2")
      .some((el) => el.getAttribute("src") === "display-2.webp"),
  ).toBe(true);
});
test("uses URL filters for the query and resets pagination on filter changes", async () => {
  (getGalleryPage as jest.Mock).mockResolvedValue({
    works: [],
    cursor: null,
    more: false,
  });
  mount("/works?category=urban-sketches&year=2026");
  await waitFor(() =>
    expect(getGalleryPage).toHaveBeenCalledWith(
      "urban-sketches",
      "2026",
      null,
      "",
    ),
  );
  await screen.findByRole("option", { name: "2024" });
  fireEvent.change(screen.getByLabelText("Year"), {
    target: { value: "2024" },
  });
  await waitFor(() =>
    expect(getGalleryPage).toHaveBeenCalledWith(
      "urban-sketches",
      "2024",
      null,
      "",
    ),
  );
  expect(await screen.findByText("No works found")).toBeInTheDocument();
});
test("failed initial query can be retried without losing filters", async () => {
  (getGalleryPage as jest.Mock)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({
      works: [work("retry")],
      cursor: null,
      more: false,
    });
  mount("/works?year=2024");
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByText("Sketch retry");
  expect(getGalleryPage).toHaveBeenLastCalledWith("", "2024", null, "");
});

test("finishes with a decorative divider rather than an end message", async () => {
  (getGalleryPage as jest.Mock).mockResolvedValue({
    works: [work("last")],
    cursor: null,
    more: false,
  });
  mount();
  await screen.findByText("Sketch last");
  expect(screen.getByTestId("gallery-end")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  expect(screen.queryByText(/reached the end/)).not.toBeInTheDocument();
});

test("old material URLs retain the medium while changing year", async () => {
  (getGalleryPage as jest.Mock).mockResolvedValue({
    works: [],
    cursor: null,
    more: false,
  });
  mount("/works?category=graphite&year=2026");
  await waitFor(() =>
    expect(getGalleryPage).toHaveBeenCalledWith("", "2026", null, "graphite"),
  );
  await screen.findByRole("option", { name: "2024" });
  fireEvent.change(screen.getByLabelText("Year"), {
    target: { value: "2024" },
  });
  await waitFor(() =>
    expect(getGalleryPage).toHaveBeenCalledWith("", "2024", null, "graphite"),
  );
  expect(await screen.findByText("No works found")).toBeInTheDocument();
});
test("Other collection does not implicitly select Other medium", async () => {
  (getGalleryPage as jest.Mock).mockResolvedValue({
    works: [],
    cursor: null,
    more: false,
  });
  mount("/works?category=other");
  await waitFor(() =>
    expect(getGalleryPage).toHaveBeenCalledWith("other", "", null, ""),
  );
  expect(await screen.findByText("No works found")).toBeInTheDocument();
});

test("multi-image work loads only its cover thumbnail until the detail opens", async () => {
  (getGalleryPage as jest.Mock).mockResolvedValue({
    works: [
      {
        ...work("multi"),
        images: [
          { id: "a", imageLink: "full-a", thumbLink: "thumb-a" },
          { id: "b", imageLink: "full-b", thumbLink: "thumb-b" },
        ],
        coverImageId: "b",
        featuredImageId: "a",
      },
    ],
    cursor: null,
    more: false,
  });
  mount();
  const title = await screen.findByText("Sketch multi");
  expect(title).toBeInTheDocument();
  expect(screen.getAllByRole("img")).toHaveLength(1);
  expect(screen.getByRole("img")).toHaveAttribute("src", "thumb-b");
  fireEvent.click(screen.getByRole("button", { name: "View Sketch multi" }));
  expect(screen.getAllByRole("img")).toHaveLength(2);
  expect(screen.getByLabelText("Artwork image collection")).toBeInTheDocument();
});

test("view toggle preserves filters, avoids grid fetching in book mode, and clearing keeps the selected view", async () => {
  (getGalleryPage as jest.Mock).mockResolvedValue({
    works: [work("toggle")],
    cursor: null,
    more: false,
  });
  mount("/works?view=sketchbook&category=portraits&year=2024");
  expect(await screen.findByTestId("sketchbook-props")).toHaveTextContent(
    '"category":"portraits"',
  );
  expect(getGalleryPage).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Sketchbook" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await waitFor(() =>
    expect(screen.getByTestId("sketchbook-props")).toHaveTextContent(
      '"year":""',
    ),
  );
  expect(screen.getByRole("button", { name: "Sketchbook" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  fireEvent.click(screen.getByRole("button", { name: "Grid" }));
  await screen.findByText("Sketch toggle");
  expect(getGalleryPage).toHaveBeenCalledWith("", "", null, "");
});

test("clearing artwork filters retains the newest-first sketchbook preference", async () => {
  mount("/works?view=sketchbook&bookOrder=newest&category=portraits");
  expect(await screen.findByTestId("sketchbook-props")).toHaveTextContent(
    '"order":"newest"',
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await waitFor(() =>
    expect(screen.getByTestId("sketchbook-props")).toHaveTextContent(
      '"category":""',
    ),
  );
  expect(screen.getByTestId("sketchbook-props")).toHaveTextContent(
    '"order":"newest"',
  );
});
