import emailjs from "emailjs-com";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import Orders from "./Orders";
import { uploadReferences } from "../../lib/images";
import { getDocs, setDoc, doc } from "firebase/firestore";
jest.mock("../../firebase", () => ({ db: {} }));
jest.mock("../../lib/images", () => ({
  uploadReferences: jest.fn(),
  cleanupUploads: jest.fn(),
}));
jest.mock("firebase/firestore", () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  setDoc: jest.fn(),
  getDocs: jest.fn(),
  Timestamp: { now: jest.fn(() => 123) },
}));
jest.mock("aos", () => ({ init: jest.fn() }));
jest.mock("emailjs-com", () => ({
  send: jest.fn(() => Promise.resolve({ status: 200, text: "ok" })),
}));
jest.mock("react-slick", () => ({
  __esModule: true,
  default: ({ children }: any) => <div>{children}</div>,
}));
jest.mock("react-select", () => ({
  __esModule: true,
  default: ({ options, onChange }: any) => (
    <select
      aria-label="Country Code"
      onChange={(e) =>
        onChange(options.find((o: any) => o.value === e.target.value))
      }
    >
      <option value="">Choose</option>
      {options.map((o: any, i: number) => (
        <option key={i} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  ),
}));
beforeEach(() => {
  jest.clearAllMocks();
  (emailjs.send as jest.Mock).mockResolvedValue({ status: 200, text: "ok" });
  window.scrollTo = jest.fn();
  (getDocs as jest.Mock).mockResolvedValue({ forEach: () => {} });
  (doc as jest.Mock).mockImplementation(
    (_db: any, _name: any, id?: string) => ({ id: id || "stable-order-id" }),
  );
  (setDoc as jest.Mock).mockResolvedValue(undefined);
});
async function fill() {
  render(
    <HelmetProvider>
      <Orders />
    </HelmetProvider>,
  );
  await screen.findByText("B/W Portrait");
  fireEvent.click(screen.getByText("B/W Portrait"));
  fireEvent.change(screen.getByLabelText("Tell us your vision"), {
    target: { value: "A city sketch" },
  });
  fireEvent.click(screen.getByText("Next"));
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Test Artist" },
  });
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "artist@example.test" },
  });
  const country = screen.getByLabelText("Country Code");
  fireEvent.change(country, {
    target: { value: (country as HTMLSelectElement).options[1].value },
  });
  fireEvent.change(screen.getByLabelText("Mobile Number"), {
    target: { value: "1234567890" },
  });
  fireEvent.change(screen.getByLabelText("Instagram Username"), {
    target: { value: "testartist" },
  });
  fireEvent.click(screen.getByText("Email", { selector: ".card-body" }));
  fireEvent.change(screen.getByLabelText("Delivery Location"), {
    target: { value: "Test city" },
  });
}
test("upload failure is caught, preserves the brief and allows retry", async () => {
  (uploadReferences as jest.Mock)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ urls: [], paths: [] });
  await fill();
  fireEvent.click(screen.getByText("Submit"));
  await screen.findByText(
    "Could not submit the order. Your details are preserved; please retry.",
  );
  expect(screen.getByLabelText("Name")).toHaveValue("Test Artist");
  expect(setDoc).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Submit"));
  await screen.findByText(
    "Order received successfully! We will get back to you soon.",
  );
  expect(setDoc).toHaveBeenCalledTimes(1);
});
test("database retry reuses completed uploads and the order document ID", async () => {
  (uploadReferences as jest.Mock).mockResolvedValue({
    urls: ["reference"],
    paths: ["path"],
  });
  (setDoc as jest.Mock)
    .mockRejectedValueOnce(new Error("response lost"))
    .mockResolvedValueOnce(undefined);
  await fill();
  fireEvent.click(screen.getByText("Submit"));
  await screen.findByText(
    "Could not submit the order. Your details are preserved; please retry.",
  );
  fireEvent.click(screen.getByText("Submit"));
  await screen.findByText(
    "Order received successfully! We will get back to you soon.",
  );
  expect(setDoc).toHaveBeenCalledTimes(2);
  expect(uploadReferences).toHaveBeenCalledTimes(1);
  expect((setDoc as jest.Mock).mock.calls[0][0].id).toBe(
    (setDoc as jest.Mock).mock.calls[1][0].id,
  );
});
