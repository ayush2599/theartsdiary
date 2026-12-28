import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SketchbookCollection from "./SketchbookCollection";
import { getSketchbookWorks } from "../../lib/gallery";
jest.mock("../../lib/gallery", () => ({ getSketchbookWorks: jest.fn() }));
jest.mock("./Sketchbook", () => ({
  Sketchbook: ({ works }: any) => (
    <div data-testid="book">
      {works.map((w: any) => (
        <span key={w.id}>{w.title}</span>
      ))}
    </div>
  ),
}));
const props = {
  category: "portraits",
  year: "",
  medium: "graphite",
  onSelect: jest.fn(),
  onGrid: jest.fn(),
};
beforeEach(() => jest.clearAllMocks());
test("complete filtered chronology starts with the oldest work", async () => {
  (getSketchbookWorks as jest.Mock).mockResolvedValue([
    { id: "new", year: 2024, title: "Newer" },
    { id: "old", year: 2018, title: "Older" },
  ]);
  render(<SketchbookCollection {...props} />);
  expect(screen.getByRole("status")).toHaveTextContent("Gathering");
  expect(await screen.findByTestId("book")).toHaveTextContent("OlderNewer");
  expect(getSketchbookWorks).toHaveBeenCalledWith("portraits", "", "graphite");
});
test("failed metadata reads can be retried, and empty filters have a useful state", async () => {
  (getSketchbookWorks as jest.Mock)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce([]);
  render(<SketchbookCollection {...props} />);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Retry sketchbook" }));
  expect(await screen.findByText("No works found")).toBeInTheDocument();
});
test("a late result from an older filter cannot replace the current edition", async () => {
  let finish: (value: any) => void = () => {};
  (getSketchbookWorks as jest.Mock)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValueOnce([{ id: "current", title: "Current", year: 2024 }]);
  const { rerender } = render(<SketchbookCollection {...props} />);
  rerender(<SketchbookCollection {...props} year="2024" />);
  await screen.findByText("Current");
  finish([{ id: "stale", title: "Stale", year: 2018 }]);
  await waitFor(() =>
    expect(screen.getByTestId("book")).toHaveTextContent("Current"),
  );
  expect(screen.queryByText("Stale")).not.toBeInTheDocument();
});
