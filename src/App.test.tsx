import React from "react";
import { render, screen } from "@testing-library/react";
import App from "./App";
jest.mock("./firebase", () => ({ auth: {} }));
jest.mock("react-firebase-hooks/auth", () => ({
  useAuthState: () => [null, false],
}));
jest.mock("./components/Orders/Orders", () => () => <div>Orders</div>);
jest.mock("./components/Home/Home", () => () => <h1>Artist home</h1>);
jest.mock("./components/Footer/Footer", () => () => <footer>Footer</footer>);
beforeEach(() => {
  window.matchMedia = jest
    .fn()
    .mockReturnValue({
      matches: false,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    });
});
test("renders public navigation and the home route", () => {
  window.history.replaceState({}, "", "/");
  render(<App />);
  expect(
    screen.getByRole("heading", { name: "Artist home" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "WORKS" })).toHaveAttribute(
    "href",
    "/works",
  );
  expect(
    screen.getByRole("button", { name: "Toggle colour theme" }),
  ).toBeInTheDocument();
});
