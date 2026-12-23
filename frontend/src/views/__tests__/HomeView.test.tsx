import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { HomeView } from "../HomeView";
import * as entitiesApi from "../../api/entities";
import * as sourcesApi from "../../api/sources";
import * as relationsApi from "../../api/relations";

vi.mock("../../api/entities");
vi.mock("../../api/sources");
vi.mock("../../api/relations");
const authState = vi.hoisted(() => ({ user: null as null | { is_superuser: boolean } }));
vi.mock("../../auth/AuthContext", () => ({ useAuthContext: () => ({ user: authState.user }) }));
vi.mock("../../notifications/NotificationContext", () => ({
  useNotification: () => ({
    showError: vi.fn(),
    showSuccess: vi.fn(),
    showInfo: vi.fn(),
    showWarning: vi.fn(),
  }),
}));
vi.mock("react-i18next", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-i18next")>();
  return {
    ...actual,
    useTranslation: () => ({
      t: (_key: string, fallback?: string | Record<string, unknown>) => {
        if (typeof fallback === "string") {
          return fallback;
        }
        return _key;
      },
    }),
  };
});

function renderView() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <HomeView />
    </MemoryRouter>,
  );
}

describe("HomeView", () => {
  beforeEach(() => {
    vi.mocked(relationsApi.listRelations).mockResolvedValue({
      items: [],
      total: 1234,
      limit: 1,
      offset: 0,
    } as Awaited<ReturnType<typeof relationsApi.listRelations>>);
    vi.clearAllMocks();
    vi.mocked(entitiesApi.listEntities).mockResolvedValue({
      items: [],
      total: 0,
      limit: 1,
      offset: 0,
    });
    vi.mocked(sourcesApi.listSources).mockResolvedValue({
      items: [],
      total: 0,
      limit: 1,
      offset: 0,
    });
  });

  it("shows an empty-state message when no entities or sources exist", async () => {
    renderView();

    await waitFor(() => {
      expect(
        screen.getByText(
          "No data yet. Create entities and relationships to start building the graph.",
        ),
      ).toBeInTheDocument();
    });

    expect(screen.queryByText("Failed to load statistics")).not.toBeInTheDocument();
  });

  it("distinguishes an API failure from an empty graph", async () => {
    vi.mocked(entitiesApi.listEntities).mockRejectedValue(new Error("boom"));
    renderView();
    expect(await screen.findByText("research.problem")).toBeInTheDocument();
    expect(screen.queryByText(/No data yet/)).not.toBeInTheDocument();
  });

  it("shows the relations total next to entities and sources", async () => {
    renderView();
    expect(await screen.findByText((1234).toLocaleString().replace(/\s/g," "))).toBeInTheDocument();
  });

  it("says the relations count is unavailable when it cannot load", async () => {
    vi.mocked(relationsApi.listRelations).mockRejectedValue(new Error("boom"));
    renderView();
    expect(await screen.findByText("Count unavailable")).toBeInTheDocument();
  });
});

describe("HomeView entry points", () => {
  beforeEach(() => {
    vi.mocked(relationsApi.listRelations).mockResolvedValue({ items: [], total: 0, limit: 1, offset: 0 } as never);
    vi.mocked(entitiesApi.listEntities).mockResolvedValue({ items: [], total: 0, limit: 1, offset: 0 } as never);
    vi.mocked(sourcesApi.listSources).mockResolvedValue({ items: [], total: 0, limit: 1, offset: 0 } as never);
  });

  it("points visitors to the About section and the patient page", async () => {
    authState.user = null;
    renderView();
    await screen.findByText(/No data yet/);
    expect(screen.getByRole("button", { name: "home.cta_about" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /review new evidence/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /living with chronic pain/i })).toHaveAttribute("href", "/about/patients");
  });

  it("keeps the review queue as the first action for administrators", async () => {
    authState.user = { is_superuser: true };
    renderView();
    await screen.findByText(/No data yet/);
    expect(screen.getByRole("button", { name: /review new evidence/i })).toBeInTheDocument();
    authState.user = null;
  });
});
