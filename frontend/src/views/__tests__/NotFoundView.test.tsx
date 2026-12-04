import { render, screen } from "@testing-library/react";
import { createMemoryRouter, Navigate, RouterProvider } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { NotFoundView, RouteErrorView } from "../NotFoundView";

vi.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init: () => undefined },
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: "fr" } }),
}));

function Boom(): never {
  throw new Error("boom");
}

function at(path: string) {
  const router = createMemoryRouter([{
    path: "/", errorElement: <RouteErrorView />, children: [
      { index: true, element: <p>home</p> },
      { path: "account", element: <p>account page</p> },
      { path: "crash", element: <Boom /> },
      { path: "login", element: <Navigate to="/account" replace /> },
      { path: "*", element: <NotFoundView /> },
    ],
  }], { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

describe("unknown addresses and crashes", () => {
  it("shows a not-found page for an unknown address", async () => {
    at("/does-not-exist");
    expect(await screen.findByText("page_error.not_found_title")).toBeInTheDocument();
  });
  it("sends /login to the account page", async () => {
    at("/login");
    expect(await screen.findByText("account page")).toBeInTheDocument();
  });
  it("replaces React Router's developer page when a view crashes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    at("/crash");
    expect(await screen.findByText("page_error.crash_title")).toBeInTheDocument();
    expect(screen.queryByText(/Unexpected Application Error/)).toBeNull();
  });
});
