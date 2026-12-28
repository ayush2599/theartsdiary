import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { Sketchbook } from "./Sketchbook";
import { SketchbookScene } from "./SketchbookScene";
import { myWork } from "../../interface/myWork";
jest.mock("./SketchbookScene", () => ({ SketchbookScene: jest.fn() }));
const works = [
  { id: "old", title: "First marks", year: 2018 },
  { id: "new", title: "Open sky", year: 2024 },
] as myWork[];
let scene: any;
beforeEach(() => {
  scene = {
    turn: jest.fn().mockResolvedValue(undefined),
    close: jest.fn().mockResolvedValue(undefined),
    preload: jest.fn(),
    dispose: jest.fn(),
    hitArtwork: jest.fn().mockReturnValue(true),
  };
  (SketchbookScene as jest.Mock).mockImplementation(() => scene);
});
test("cover opens first work, arrows reach the end, and title opens the existing detail", async () => {
  const onSelect = jest.fn();
  render(<Sketchbook works={works} onSelect={onSelect} onGrid={jest.fn()} />);
  expect(
    screen.getByRole("button", { name: "Previous sketchbook page" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Open the sketchbook" }));
  await screen.findByRole("button", { name: /First marks/ });
  expect(scene.turn).toHaveBeenCalledWith(works[0], 0, 2, expect.any(Function));
  fireEvent.click(screen.getByRole("button", { name: "Next sketchbook page" }));
  await screen.findByRole("button", { name: /Open sky/ });
  expect(
    screen.getByRole("button", { name: "Next sketchbook page" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /Open sky/ }));
  expect(onSelect).toHaveBeenCalledWith(works[1]);
  fireEvent.click(screen.getByRole("button", { name: "Close sketchbook" }));
  await screen.findByRole("button", { name: "Open the sketchbook" });
});
test("rapid input cannot start overlapping turns and image failures preserve the cover for retry", async () => {
  let reject: (error: Error) => void = () => {};
  scene.turn.mockImplementation(
    () =>
      new Promise((_, no) => {
        reject = no;
      }),
  );
  render(<Sketchbook works={works} onSelect={jest.fn()} onGrid={jest.fn()} />);
  const open = screen.getByRole("button", { name: "Open the sketchbook" });
  fireEvent.click(open);
  fireEvent.click(open);
  expect(scene.turn).toHaveBeenCalledTimes(1);
  reject(new Error("offline"));
  await screen.findByRole("alert");
  expect(
    screen.getByRole("button", { name: "Open the sketchbook" }),
  ).toBeInTheDocument();
  scene.turn.mockResolvedValue(undefined);
  fireEvent.click(screen.getByRole("button", { name: "Retry page" }));
  await screen.findByRole("button", { name: /First marks/ });
});
test("keyboard navigation is bounded and cleanup releases WebGL resources", async () => {
  const { unmount } = render(
    <Sketchbook works={works} onSelect={jest.fn()} onGrid={jest.fn()} />,
  );
  const stage = screen.getByLabelText(/Sketchbook cover/);
  fireEvent.keyDown(stage, { key: "ArrowLeft" });
  expect(scene.turn).not.toHaveBeenCalled();
  fireEvent.keyDown(stage, { key: "ArrowRight" });
  await screen.findByRole("button", { name: /First marks/ });
  fireEvent.keyDown(stage, { key: "End" });
  await screen.findByRole("button", { name: /Open sky/ });
  unmount();
  expect(scene.dispose).toHaveBeenCalledTimes(1);
});
test("unsupported WebGL offers retry and the grid remains available", async () => {
  (SketchbookScene as jest.Mock).mockImplementation(() => {
    throw new Error("WebGL unavailable");
  });
  const onGrid = jest.fn();
  render(<Sketchbook works={works} onSelect={jest.fn()} onGrid={onGrid} />);
  expect(screen.getByRole("status")).toHaveTextContent(/unavailable/);
  fireEvent.click(screen.getByRole("button", { name: "Back to grid" }));
  expect(onGrid).toHaveBeenCalled();
});
