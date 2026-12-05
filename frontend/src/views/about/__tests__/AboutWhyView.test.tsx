import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { AboutLayout } from "../AboutLayout";
import { AboutWhyView } from "../AboutWhyView";
import en from "../../../i18n/en.json";
import fr from "../../../i18n/fr.json";

function renderAbout(path = "/about") {
  const router = createMemoryRouter(
    [{ path: "/about", element: <AboutLayout />, children: [{ index: true, element: <AboutWhyView /> }] }],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

describe("About — why page", () => {
  it("states the point as the page heading", () => {
    renderAbout();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/keep the conditions of every result/i);
  });

  it("draws the result with its five roles and the source", () => {
    renderAbout();
    const drawing = screen.getByRole("img", { name: /source article/i });
    for (const role of ["Population", "Intervention", "Comparator", "Measure", "Timing"]) {
      expect(within(drawing).getByText(role)).toBeInTheDocument();
    }
  });

  it("shows what the Assis trial actually compared", () => {
    renderAbout();
    expect(screen.getByText("Walking or running on land")).toBeInTheDocument();
    expect(screen.getByText(/no advantage shown for water/i)).toBeInTheDocument();
  });

  it("links to the platform", () => {
    renderAbout();
    expect(screen.getByRole("link", { name: /browse topics/i })).toHaveAttribute("href", "/entities");
  });
});

describe("About translations", () => {
  function keys(value: unknown, prefix = ""): string[] {
    if (typeof value !== "object" || value === null) return [prefix];
    return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
  }

  it("has the same keys in French and English", () => {
    expect(keys(fr.about).sort()).toEqual(keys(en.about).sort());
  });
});
