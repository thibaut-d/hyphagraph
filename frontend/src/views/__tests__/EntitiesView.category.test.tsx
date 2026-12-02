/**
 * The category in the URL (sidebar links) drives the entity list, and the
 * category filter writes the URL back. Uses the real router and the real
 * persisted-filters hook; only the API and heavy children are mocked.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import { EntitiesView } from "../EntitiesView";
import * as entityApi from "../../api/entities";
import { NotificationProvider } from "../../notifications/NotificationContext";

vi.mock("../../api/entities");
vi.mock("../../components/filters", () => ({
  FilterDrawer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  FilterSection: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CheckboxFilter: () => null,
  SearchFilter: () => null,
  RangeFilter: () => null,
}));
vi.mock("../../components/ScrollToTop", () => ({ ScrollToTop: () => null }));
vi.mock("../../components/ExportMenu", () => ({ ExportMenu: () => null }));
vi.mock("../../hooks/useInfiniteScroll", () => ({ useInfiniteScroll: () => ({ current: null }) }));

const filterOptions = {
  ui_categories: [
    { id: "drugs", label: { en: "Drugs", fr: "Médicaments" } },
    { id: "outcomes", label: { en: "Outcomes", fr: "Critères" } },
  ],
  consensus_levels: null,
  evidence_quality_range: null,
  year_range: null,
};

function renderAt(path: string) {
  const router = createMemoryRouter([{ path: "/entities", element: <EntitiesView /> }], {
    initialEntries: [path],
  });
  render(
    <NotificationProvider>
      <RouterProvider router={router} />
    </NotificationProvider>,
  );
  return router;
}

/** Categories passed to the most recent listEntities call. */
function lastRequestedCategories() {
  const calls = vi.mocked(entityApi.listEntities).mock.calls;
  return calls[calls.length - 1]?.[0]?.ui_category_id;
}

describe("EntitiesView category from the URL", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    vi.mocked(entityApi.listEntities).mockResolvedValue({ items: [], total: 0, limit: 50, offset: 0 });
    vi.mocked(entityApi.getEntityFilterOptions).mockResolvedValue(filterOptions as never);
  });

  it("filters the list by the category in the URL", async () => {
    renderAt("/entities?ui_category_id=drugs");
    await waitFor(() => expect(lastRequestedCategories()).toEqual(["drugs"]));
  });

  it("switches category when the URL changes", async () => {
    const router = renderAt("/entities?ui_category_id=drugs");
    await waitFor(() => expect(lastRequestedCategories()).toEqual(["drugs"]));
    await act(async () => {
      await router.navigate("/entities?ui_category_id=outcomes");
    });
    await waitFor(() => expect(lastRequestedCategories()).toEqual(["outcomes"]));
  });

  it("shows every entity again when navigating to the plain list", async () => {
    const router = renderAt("/entities?ui_category_id=drugs");
    await waitFor(() => expect(lastRequestedCategories()).toEqual(["drugs"]));
    await act(async () => {
      await router.navigate("/entities");
    });
    await waitFor(() => expect(lastRequestedCategories()).toBeUndefined());
    expect(router.state.location.search).toBe("");
  });

  it("clears the URL when the category chip is removed", async () => {
    const router = renderAt("/entities?ui_category_id=drugs");
    const label = await screen.findByText(/^Category:/);
    const deleteIcon = label.closest(".MuiChip-root")?.querySelector(".MuiChip-deleteIcon");
    expect(deleteIcon).toBeTruthy();
    await act(async () => {
      deleteIcon!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await waitFor(() => expect(router.state.location.search).toBe(""));
    await waitFor(() => expect(lastRequestedCategories()).toBeUndefined());
  });

  it("writes a remembered category filter into the URL", async () => {
    window.localStorage.setItem("entities-filters", JSON.stringify({ ui_category_id: ["outcomes"] }));
    const router = renderAt("/entities");
    await waitFor(() => expect(router.state.location.search).toBe("?ui_category_id=outcomes"));
    expect(lastRequestedCategories()).toEqual(["outcomes"]);
  });
});

describe("EntitiesView sorting", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    vi.mocked(entityApi.listEntities).mockResolvedValue({ items: [], total: 0, limit: 50, offset: 0 });
    vi.mocked(entityApi.getEntityFilterOptions).mockResolvedValue(filterOptions as never);
  });

  const lastSort = () => {
    const calls = vi.mocked(entityApi.listEntities).mock.calls;
    return calls[calls.length - 1]?.[0]?.sort;
  };

  it("lists the entities with the most relations first by default", async () => {
    renderAt("/entities");
    await waitFor(() => expect(lastSort()).toBe("relations"));
  });

  it("reloads with the chosen order and remembers it", async () => {
    renderAt("/entities");
    await waitFor(() => expect(lastSort()).toBe("relations"));
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Sort by" }));
    fireEvent.click(within(await screen.findByRole("listbox")).getByRole("option", { name: "Most recent" }));
    await waitFor(() => expect(lastSort()).toBe("recent"));
    expect(window.localStorage.getItem("entities-sort")).toBe("recent");
  });

  it("ignores an unknown stored order", async () => {
    window.localStorage.setItem("entities-sort", "popularity");
    renderAt("/entities");
    await waitFor(() => expect(lastSort()).toBe("relations"));
  });
});
