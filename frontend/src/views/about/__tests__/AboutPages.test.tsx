import { render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AboutLayout } from "../AboutLayout";
import { AboutWhyView } from "../AboutWhyView";
import { AboutHowView } from "../AboutHowView";
import { AboutPhysicianView } from "../AboutPhysicianView";
import { AboutReadingView } from "../AboutReadingView";
import { AboutProjectView } from "../AboutProjectView";
import { AboutPatientsView } from "../AboutPatientsView";
import { AboutMethodsView } from "../AboutMethodsView";
import { AboutHypergraphView } from "../AboutHypergraphView";
import { getEntity } from "../../../api/entities";

vi.mock("../../../api/entities", () => ({ getEntity: vi.fn() }));

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        path: "/about",
        element: <AboutLayout />,
        children: [
          { index: true, element: <AboutWhyView /> },
          { path: "how-it-works", element: <AboutHowView /> },
          { path: "physician", element: <AboutPhysicianView /> },
          { path: "reading", element: <AboutReadingView /> },
          { path: "project", element: <AboutProjectView /> },
          { path: "patients", element: <AboutPatientsView /> },
          { path: "methods", element: <AboutMethodsView /> },
          { path: "hypergraph", element: <AboutHypergraphView /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  vi.mocked(getEntity).mockReset();
  vi.mocked(getEntity).mockRejectedValue(new Error("not found"));
});

describe("About section frame", () => {
  it("lists the pages as tabs and selects the current one", () => {
    renderAt("/about/how-it-works");
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Why", "How it works", "Physician space", "Reading a page", "Scores", "Data", "The project", "For patients"]);
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
  });

  it("splits the pages into two chapters", () => {
    renderAt("/about/methods");
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["From RAG to hypergraph", "Understanding the hypergraph"]);
    expect(screen.getByRole("link", { name: "The essentials" })).toHaveAttribute("href", "/about");
    expect(screen.getByRole("link", { name: "Going further" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("link", { name: /next/i })).toHaveAttribute("href", "/about/hypergraph");
  });

  it("links each page to the next one", () => {
    renderAt("/about");
    expect(screen.getByRole("link", { name: /next/i })).toHaveAttribute("href", "/about/how-it-works");
  });
});

it("links the physician guide to current public examples and signed-in preparation", () => {
  renderAt("/about/physician");
  expect(screen.getByRole("tab", { name: "Physician space" })).toHaveAttribute("aria-selected", "true");
  for (const entry of ["diagnosis", "treatment", "referral", "followup"]) {
    expect(screen.getByRole("link", { name: "care." + entry })).toHaveAttribute("href", "/?mode=physician&care=" + entry);
  }
  expect(screen.getByRole("note")).toHaveTextContent("care.warning");
  expect(screen.getByRole("link", { name: "about.physician.open" })).toHaveAttribute("href", "/?prepare=");
  expect(screen.getByRole("link", { name: /next/i })).toHaveAttribute("href", "/about/reading");
});

describe("About — how it works", () => {
  it("shows the four steps in order", () => {
    renderAt("/about/how-it-works");
    const steps = screen.getAllByRole("heading", { level: 3 }).slice(0, 4).map((h) => h.textContent);
    expect(steps).toEqual(["Import", "Extract", "Compute", "Read"]);
  });

  it("highlights each role in the passage", () => {
    renderAt("/about/how-it-works");
    const marks = screen.getByTestId("about-how-passage").querySelectorAll("mark");
    expect(Array.from(marks).map((m) => m.getAttribute("data-role"))).toEqual([
      "population",
      "intervention",
      "comparator",
      "measure",
      "timing",
    ]);
  });
});

describe("About — reading a topic page", () => {
  it("explains the four tabs", () => {
    renderAt("/about/reading");
    for (const question of [/outcome by outcome/i, /rest on/i, /contradict/i, /which passages/i]) {
      expect(screen.getByRole("heading", { name: question })).toBeInTheDocument();
    }
  });

  it("offers the example page only when it exists", async () => {
    vi.mocked(getEntity).mockResolvedValue({ id: "e1" } as never);
    renderAt("/about/reading");
    await waitFor(() =>
      expect(screen.getByRole("link", { name: /open the fibromyalgia page/i })).toHaveAttribute(
        "href",
        "/entities/fibromyalgia",
      ),
    );
    expect(screen.getByRole("link", { name: /next/i })).toHaveAttribute("href", "/about/scores");
  });

  it("hides the example when the topic is missing", async () => {
    renderAt("/about/reading");
    await waitFor(() => expect(getEntity).toHaveBeenCalled());
    expect(screen.queryByRole("link", { name: /fibromyalgia/i })).not.toBeInTheDocument();
  });
});

describe("About — the project", () => {
  it("shows the seven workstreams in order and links to the code", () => {
    renderAt("/about/project");
    const items = within(screen.getByRole("region", { name: /seven workstreams/i })).getAllByRole("listitem");
    expect(items).toHaveLength(7);
    expect(items[0]).toHaveTextContent("Choose a reference corpus");
    expect(screen.getByRole("link", { name: /see the code/i })).toHaveAttribute("href", "https://github.com/thibaut-d/hyphagraph");
  });

  it("invites readers to write", () => {
    renderAt("/about/project");
    expect(screen.getByRole("link", { name: "Write to us" })).toHaveAttribute("href", "/contact");
  });

  it("leads to the patients page", () => {
    renderAt("/about/project");
    expect(screen.getByRole("link", { name: /next/i })).toHaveAttribute("href", "/about/patients");
  });
});

describe("About — for patients", () => {
  it("says what the site does not do, and points to a professional", () => {
    renderAt("/about/patients");
    expect(screen.getByRole("heading", { level: 1, name: /living with chronic pain/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    const notList = screen.getByRole("heading", { name: /does not do/i }).parentElement!;
    expect(within(notList).getAllByRole("listitem")).toHaveLength(4);
    expect(within(notList).getByText(/diagnosis/i)).toBeInTheDocument();
    expect(screen.getByText(/see a health professional/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /search a topic/i })).toHaveAttribute("href", "/search");
  });

  it("is the last page: no next link", () => {
    renderAt("/about/patients");
    expect(screen.queryByRole("link", { name: /next/i })).not.toBeInTheDocument();
  });
});

describe("About — going further", () => {
  it("compares the methods and cites the published figures", () => {
    renderAt("/about/methods");
    expect(screen.getByRole("heading", { level: 1, name: /three ways to retrieve/i })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /HyperGraphRAG 35.35/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Luo et al/ })).toHaveAttribute("href", expect.stringContaining("neurips.cc"));
  });

  it("explains the hypergraph with the engine's own formulas", () => {
    renderAt("/about/hypergraph");
    const table = screen.getByTestId("about-hyper-example");
    expect(within(table).getAllByRole("row")).toHaveLength(5);
    // A 0.72, B 0.60, C 0.455, D 0.30 → Σw 2.075, Σw·c 0.865, Σw·|c| 1.775
    expect(screen.getByText("0.42")).toBeInTheDocument();
    expect(screen.getByText("87%")).toBeInTheDocument();
    expect(screen.getByText("51%")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "inference/claims.py" })[0]).toHaveAttribute("href", expect.stringContaining("/backend/app/services/inference/claims.py"));
    expect(screen.queryByRole("link", { name: /next/i })).not.toBeInTheDocument();
  });
});
