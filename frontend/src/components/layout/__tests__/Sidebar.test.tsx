import { describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { Sidebar } from "../Sidebar";
import { siteDisplayName } from "../../../config/site";
import type { UserRead } from "../../../types/auth";
import type { UICategoryOption } from "../../../api/entities";

const user = { id: "u1", email: "a@b.c", is_superuser: false } as UserRead;
const admin = { ...user, is_superuser: true } as UserRead;
const categories = [
  { id: "drugs", label: { en: "Drugs", fr: "Médicaments" } },
  { id: "outcomes", label: { en: "Outcomes", fr: "Critères" } },
] as UICategoryOption[];

function renderSidebar({
  path = "/",
  currentUser = null as UserRead | null,
  cats = [] as UICategoryOption[],
  onNavigate = vi.fn(),
  onReportBug = vi.fn(),
  openReports = 0,
} = {}) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Sidebar user={currentUser} categories={cats} onNavigate={onNavigate} onReportBug={onReportBug} openReports={openReports} />
    </MemoryRouter>,
  );
  return { onNavigate, onReportBug };
}

const nav = () => screen.getByRole("navigation", { name: "Navigation" });

describe("Sidebar", () => {
  it("shows the site name linking home", () => {
    renderSidebar();
    expect(screen.getByRole("link", { name: siteDisplayName })).toHaveAttribute("href", "/");
  });

  it("offers the contact page to visitors and closes the menu on the way", () => {
    const { onNavigate } = renderSidebar();
    const link = screen.getByRole("link", { name: "Write to us" });
    expect(link).toHaveAttribute("href", "/contact");
    fireEvent.click(link);
    expect(onNavigate).toHaveBeenCalledOnce();
  });

  it("lists the Explore entries for visitors, without search or contribution", () => {
    renderSidebar();
    const links = within(nav()).getAllByRole("link").map((link) => link.textContent);
    expect(links).toEqual(["Home", "Entities", "Sources", "Relations", "Inferences", "About", "Ask with your own AI", "Follow what is new", "Prepare a meta-analysis"]);
    expect(within(nav()).queryByText("Contribute")).not.toBeInTheDocument();
    expect(within(nav()).queryByText("Review queue")).not.toBeInTheDocument();
  });

  it("shows a collapsed Contribute section to signed-in users and expands it", () => {
    renderSidebar({ currentUser: user });
    const toggle = within(nav()).getByRole("button", { name: "Contribute" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(within(nav()).getByRole("link", { name: "Import from PubMed" })).toHaveAttribute(
      "href",
      "/sources/import-pubmed",
    );
    expect(within(nav()).queryByText("Administration")).not.toBeInTheDocument();
  });

  it("opens Contribute when one of its pages is current", () => {
    renderSidebar({ currentUser: user, path: "/sources/new" });
    expect(within(nav()).getByRole("button", { name: "Contribute" })).toHaveAttribute("aria-expanded", "true");
    expect(within(nav()).getByRole("link", { name: "Add a source" })).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByRole("link", { name: "Sources" })).not.toHaveAttribute("aria-current");
  });

  it("shows Administration to superusers", () => {
    renderSidebar({ currentUser: admin });
    expect(within(nav()).getByRole("link", { name: "Review queue" })).toHaveAttribute("href", "/review-queue");
    expect(within(nav()).getByRole("link", { name: "Administration" })).toHaveAttribute("href", "/admin");
  });

  it("links administrators to waiting reports, and shows no badge at zero", () => {
    renderSidebar({ currentUser: admin });
    expect(within(nav()).queryByRole("link", { name: /open report/ })).not.toBeInTheDocument();
    cleanup();
    renderSidebar({ currentUser: admin, openReports: 3 });
    const badge = within(nav()).getByRole("link", { name: /open report/ });
    expect(badge).toHaveTextContent("3");
    expect(badge).toHaveAttribute("href", "/admin?tab=reports");
  });

  it("marks the parent list active on a detail page", () => {
    renderSidebar({ path: "/entities/fibromyalgia" });
    expect(within(nav()).getByRole("link", { name: "Entities" })).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it("expands entity categories and links each one", () => {
    renderSidebar({ cats: categories });
    fireEvent.click(within(nav()).getByRole("button", { name: "Filter by category" }));
    expect(within(nav()).getByRole("link", { name: "Drugs" })).toHaveAttribute(
      "href",
      "/entities?ui_category_id=drugs",
    );
  });

  it("marks the current category instead of the whole list", () => {
    renderSidebar({ cats: categories, path: "/entities?ui_category_id=outcomes" });
    expect(within(nav()).getByRole("link", { name: "Outcomes" })).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByRole("link", { name: "Entities" })).not.toHaveAttribute("aria-current");
  });

  it("reports navigation so the drawer can close", () => {
    const { onNavigate } = renderSidebar();
    fireEvent.click(within(nav()).getByRole("link", { name: "Sources" }));
    expect(onNavigate).toHaveBeenCalled();
  });

  it("opens the bug report", () => {
    const { onReportBug } = renderSidebar();
    fireEvent.click(screen.getByRole("button", { name: "Report a problem" }));
    expect(onReportBug).toHaveBeenCalled();
  });
});

describe("Sidebar section state", () => {
  it("expands Contribute when navigation reaches one of its pages", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router-dom");
    const { act } = await import("@testing-library/react");
    const router = createMemoryRouter(
      [{ path: "*", element: <Sidebar user={user} categories={[]} onReportBug={vi.fn()} /> }],
      { initialEntries: ["/"] },
    );
    render(<RouterProvider router={router} />);
    const toggle = within(nav()).getByRole("button", { name: "Contribute" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await act(async () => {
      await router.navigate("/sources/new");
    });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });
});
