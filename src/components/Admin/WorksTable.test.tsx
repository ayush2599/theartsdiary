import React from "react";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { library } from "@fortawesome/fontawesome-svg-core";
import { faAdd, faEdit, faTrash } from "@fortawesome/free-solid-svg-icons";
import WorksTable from "./WorksTable";
import { myWork } from "../../interface/myWork";
library.add(faAdd, faEdit, faTrash);
const work = {
  id: "work-id",
  title: "Study",
  year: 2024,
  category: "Portraits",
  categoryKey: "portraits",
  mediums: ["graphite", "digital"],
  style: "hyperrealism",
  format: "sketchbook-page",
  size: "A5",
  imageLink: "old",
  images: [
    { id: "a", imageLink: "display-a", smallLink: "small-a" },
    { id: "b", imageLink: "display-b", smallLink: "small-b" },
  ],
  coverImageId: "b",
  featuredImageId: "a",
  isFeatured: true,
  isUrbanFeatured: true,
} as myWork;
test("important columns show canonical metadata, cover preview and selected image positions", () => {
  render(
    <WorksTable
      works={[work]}
      onAdd={jest.fn()}
      onEdit={jest.fn()}
      onDelete={jest.fn()}
    />,
  );
  const table = screen.getByRole("table", { name: "Manage artworks" });
  for (const name of [
    "Preview",
    "Title",
    "Year",
    "Category",
    "Medium",
    "Style",
    "Format / Size",
    "Images",
    "Featured",
  ])
    expect(
      within(table).getByRole("columnheader", { name }),
    ).toBeInTheDocument();
  for (const text of [
    "Graphite + Digital",
    "Hyperrealism",
    "Sketchbook Page",
    "A5",
    "2 images",
    "Cover: 2 · Featured: 1",
    "Home",
    "Sketchbook",
  ])
    expect(within(table).getByText(text)).toBeInTheDocument();
  expect(screen.getByAltText("Cover of Study")).toHaveAttribute(
    "src",
    "small-b",
  );
});
test("existing edit/delete/add callbacks receive the correct work and ID", () => {
  const onAdd = jest.fn(),
    onEdit = jest.fn(),
    onDelete = jest.fn();
  render(
    <WorksTable
      works={[work]}
      onAdd={onAdd}
      onEdit={onEdit}
      onDelete={onDelete}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Add artwork" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit Study" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete Study" }));
  expect(onAdd).toHaveBeenCalledTimes(1);
  expect(onEdit).toHaveBeenCalledWith(work);
  expect(onDelete).toHaveBeenCalledWith("work-id");
});
test("legacy records show their material and single image without migration", () => {
  render(
    <WorksTable
      works={[
        {
          id: "old",
          title: "Legacy",
          category: "Graphite",
          year: 2020,
          imageLink: "old-image",
        } as myWork,
      ]}
      onAdd={jest.fn()}
      onEdit={jest.fn()}
      onDelete={jest.fn()}
    />,
  );
  expect(screen.getByText("Graphite")).toBeInTheDocument();
  expect(screen.getByText("1 image")).toBeInTheDocument();
  expect(screen.getByText("No")).toBeInTheDocument();
  expect(screen.getByText("Cover: 1")).toBeInTheDocument();
});
