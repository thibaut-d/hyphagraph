/**
 * Tests for the application shell. Sidebar and Navbar have their own tests
 * (components/layout/__tests__); this file checks how Layout assembles them.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import { Layout } from "../Layout";
import { AppThemeProvider } from "../../theme";
import { NotificationProvider } from "../../notifications/NotificationContext";

const getEntityFilterOptions = vi.fn();
vi.mock("../../api/entities", () => ({
  getEntityFilterOptions: () => getEntityFilterOptions(),
}));

const mockUseAuthContext = vi.fn();
vi.mock("../../auth/AuthContext", () => ({
  useAuthContext: () => mockUseAuthContext(),
}));

vi.mock("../GlobalSearch", () => ({
  GlobalSearch: () => <div data-testid="global-search" />,
}));
vi.mock("../ProfileMenu", () => ({
  ProfileMenu: () => <div data-testid="profile-menu" />,
}));
vi.mock("../BugReportDialog", () => ({
  BugReportDialog: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="bug report" /> : null,
}));

async function renderLayout(path = "/") {
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: <Layout />,
        children: [
          { index: true, element: <p>home page content</p> },
          { path: "entities", element: <p>entities page content</p> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <AppThemeProvider>
      <NotificationProvider>
        <RouterProvider router={router} />
      </NotificationProvider>
    </AppThemeProvider>,
  );
  // Let the entity categories request resolve before asserting.
  await act(async () => {});
  return router;
}

describe("Layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuthContext.mockReturnValue({ user: null });
    getEntityFilterOptions.mockResolvedValue({
      ui_categories: [{ id: "drugs", label: { en: "Drugs", fr: "Médicaments" } }],
    });
  });

  it("uses a single AI warning for direct physician examples only", async () => {
    const router = await renderLayout("/?mode=physician&care=referral&option=hospital");
    expect(screen.getByRole("note")).toHaveTextContent("care.warning");
    await act(async () => { await router.navigate("/?mode=physician&care=treatment&published=exact"); });
    expect(screen.queryByRole("note")).toBeNull();
    await act(async () => { await router.navigate("/?mode=physician&topic=other"); });
    expect(screen.queryByRole("note")).toBeNull();
    for (const path of ["/?mode=physician&prepare=", "/?mode=physician&review=", "/"]) {
      await act(async () => {
        await router.navigate(path);
      });
      expect(screen.getByRole("note")).toHaveTextContent("research.status");
    }
  });

  it("renders the child route inside the main landmark", async () => {
    await renderLayout("/entities");
    expect(within(screen.getByRole("main")).getByText("entities page content")).toBeInTheDocument();
  });

  it("renders the navbar with breadcrumb", async () => {
    await renderLayout("/entities");
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toHaveTextContent("Entities");
  });

  it("opens the navigation drawer from the menu button", async () => {
    await renderLayout();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const drawer = await screen.findByRole("presentation");
    expect(within(drawer).getByRole("link", { name: "Entities" })).toBeVisible();
  });

  it("passes the entity categories to the sidebar", async () => {
    await renderLayout();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const drawer = await screen.findByRole("presentation");
    await waitFor(() =>
      expect(within(drawer).getByRole("button", { name: "Filter by category" })).toBeInTheDocument(),
    );
    fireEvent.click(within(drawer).getByRole("button", { name: "Filter by category" }));
    expect(within(drawer).getByRole("link", { name: "Drugs" })).toBeInTheDocument();
  });

  it("closes the drawer after navigating", async () => {
    const router = await renderLayout();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const drawer = await screen.findByRole("presentation");
    fireEvent.click(within(drawer).getByRole("link", { name: "Entities" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/entities"));
    await waitFor(() => expect(screen.queryByRole("presentation")).not.toBeInTheDocument());
  });

  it("opens the bug report from the sidebar", async () => {
    await renderLayout();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const drawer = await screen.findByRole("presentation");
    fireEvent.click(within(drawer).getByRole("button", { name: "Report a problem" }));
    expect(screen.getByRole("dialog", { name: "bug report" })).toBeInTheDocument();
  });
});

describe("Layout keyboard access", () => {
  beforeEach(() => {
    mockUseAuthContext.mockReturnValue({ user: null });
    getEntityFilterOptions.mockResolvedValue({ ui_categories: [] });
  });

  it("offers a skip link to the main content", async () => {
    await renderLayout();
    const skip = screen.getByRole("link", { name: "Skip to content" });
    expect(skip).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });
});
