import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import RelationsView from "../RelationsView";
import * as relationsApi from "../../api/relations";
import * as searchApi from "../../api/search";
import type { RelationRead } from "../../types/relation";

vi.mock("../../api/relations");
vi.mock("../../api/search", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/search")>()),
  getSuggestions: vi.fn(),
}));
vi.mock("../../components/ExportMenu", () => ({
  ExportMenu: ({ buttonText, filterParams }: { buttonText: string; filterParams: Record<string, unknown> }) => (
    <div data-testid="export" data-filters={JSON.stringify(filterParams)}>{buttonText}</div>
  ),
}));
vi.mock("react-i18next", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-i18next")>();
  const { default: fr } = await import("../../i18n/fr.json");
  const instance = actual.getI18n?.() ?? (await import("i18next")).default.createInstance();
  await instance.init({ lng: "fr", resources: { fr: { translation: fr } }, interpolation: { escapeValue: false } });
  const t = instance.getFixedT("fr");
  return { ...actual, useTranslation: () => ({ t, i18n: instance }) };
});

function renderView(address = "/relations") {
  return render(
    <MemoryRouter initialEntries={[address]}>
      <RelationsView />
    </MemoryRouter>,
  );
}

describe("RelationsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(relationsApi.listRelations).mockResolvedValue({
      items: [
        {
          id: "rel-1",
          source_id: "source-1",
          source_title: "Trial A",
          source_year: 2024,
          kind: "treats",
          direction: "supports",
          confidence: 0.82,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          status: "confirmed",
          scope: {
            population: "Adults with fibromyalgia",
            comparator: "Placebo or sham",
            "subgroup.analysis": "Arnold 2008; Pregabalin 300 mg/day",
            "subgroup.target.severity": "serious",
            outcome_measure: "Dizziness",
          },
          roles: [
            { id: "a", entity_id: "e1", role_type: "agent", entity_slug: "pregabalin", display_names: { fr: "prégabaline" } },
            { id: "b", entity_id: "e2", role_type: "target", entity_slug: "chronic-pain", display_names: { fr: "douleur chronique" } },
          ],
        } as unknown as RelationRead,
      ],
      total: 2,
      limit: 50,
      offset: 0,
    });
  });

  it("states each relation in words, with its context and source", async () => {
    renderView();

    const link = await screen.findByRole("link", { name: "prégabaline · effet étudié sur\u00a0: douleur chronique" });
    expect(link).toHaveAttribute("href", "/relations/rel-1");
    expect(screen.getByText("Arnold 2008; Pregabalin 300 mg/day ; sévérité: grave")).toBeInTheDocument();
    expect(screen.getByText("Placebo or sham")).toBeInTheDocument();
    expect(screen.getByText("Adults with fibromyalgia")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Trial A (2024)" })).toHaveAttribute("href", "/sources/source-1");
    expect(screen.getByText("Exporter les relations")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Création en lot" })).toHaveAttribute("href", "/relations/batch");
  });

  it("names the comparator entity and keeps a relation without participants openable", async () => {
    const base = { source_id: "s", created_at: "", updated_at: "", status: "confirmed" };
    vi.mocked(relationsApi.listRelations).mockResolvedValue({
      items: [
        { ...base, id: "r1", kind: "treats", roles: [
          { id: "a", entity_id: "e1", role_type: "agent", entity_slug: "yoga" },
          { id: "b", entity_id: "e2", role_type: "target", entity_slug: "pain" },
          { id: "c", entity_id: "e3", role_type: "control_group", entity_slug: "usual-care" },
        ] },
        { ...base, id: "r2", kind: null, roles: [] },
      ] as unknown as RelationRead[],
      total: 2, limit: 50, offset: 0,
    });
    renderView();

    expect(await screen.findByText("usual care")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Relation sans titre" })).toHaveAttribute("href", "/relations/r2");
  });

  it("names what is linked when no agent is recorded", async () => {
    vi.mocked(relationsApi.listRelations).mockResolvedValue({
      items: [{
        id: "r3", source_id: "s", kind: "associated_with", direction: "neutral", confidence: 0.4,
        created_at: "", updated_at: "", status: "confirmed",
        scope: { outcome_measure: "Local genetic correlation (rho), LAVA", "subgroup.outcome.measure": "local genetic correlation", "subgroup.outcome.locus": "chr6" },
        roles: [
          { id: "a", entity_id: "e1", role_type: "condition", entity_slug: "fibromyalgia", display_names: { fr: "Fibromyalgie" } },
          { id: "b", entity_id: "e2", role_type: "target", entity_slug: "cannabis-use-disorder", display_names: { fr: "Trouble de l'usage du cannabis" } },
        ],
      }],
      total: 1, limit: 50, offset: 0,
    } as never);
    renderView();

    expect(await screen.findByRole("link", { name: "Fibromyalgie · association avec\u00a0: Trouble de l'usage du cannabis" })).toBeInTheDocument();
    expect(screen.getByText("La source ne tranche pas")).toBeInTheDocument();
    expect(screen.getByText("locus: chr6")).toBeInTheDocument();
  });

  it("loads the following page and keeps the rows already read", async () => {
    renderView();
    const first = await screen.findByRole("link", { name: /prégabaline/ });
    const page = await vi.mocked(relationsApi.listRelations).mock.results[0].value;
    vi.mocked(relationsApi.listRelations).mockResolvedValueOnce({
      ...page, items: [{ ...page.items[0], id: "rel-2" }], offset: 1,
    });

    fireEvent.click(screen.getByRole("button", { name: "Charger plus" }));

    await waitFor(() => expect(screen.getAllByRole("link", { name: /prégabaline/ })).toHaveLength(2));
    expect(first).toBeInTheDocument();
    expect(relationsApi.listRelations).toHaveBeenLastCalledWith(50, 1, { entityId: "", kind: "" });
    expect(screen.queryByRole("button", { name: "Charger plus" })).not.toBeInTheDocument();
  });

  it("keeps the rows and offers a retry when the next page fails", async () => {
    renderView();
    await screen.findByRole("link", { name: /prégabaline/ });
    vi.mocked(relationsApi.listRelations).mockRejectedValueOnce(new Error("Service indisponible"));

    fireEvent.click(screen.getByRole("button", { name: "Charger plus" }));

    expect(await screen.findByText("Service indisponible")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /prégabaline/ })).toBeInTheDocument();
  });

  it("filters by an entity found by its French name, then clears", async () => {
    vi.mocked(searchApi.getSuggestions).mockResolvedValue({
      query: "prégab",
      suggestions: [
        { id: "e1", type: "entity", label: "Prégabaline", secondary: "→ pregabalin" },
        { id: "e1", type: "entity", label: "Prégabaline (PGB)", secondary: "→ pregabalin" },
      ],
    });
    renderView();
    await screen.findByRole("link", { name: /prégabaline/ });

    const field = screen.getByRole("combobox", { name: "Entité" });
    act(() => field.focus());
    fireEvent.change(field, { target: { value: "prégab" } });
    const option = await screen.findByRole("option", { name: "Prégabaline" }, { timeout: 5000 });
    expect(screen.getAllByRole("option")).toHaveLength(1);
    fireEvent.click(option);

    await waitFor(() =>
      expect(relationsApi.listRelations).toHaveBeenLastCalledWith(50, 0, { entityId: "e1", kind: "" }));
    expect(field).toHaveValue("Prégabaline");

    fireEvent.click(screen.getByRole("button", { name: "Effacer les filtres" }));
    await waitFor(() =>
      expect(relationsApi.listRelations).toHaveBeenLastCalledWith(50, 0, { entityId: "", kind: "" }));
    expect(field).toHaveValue("");
  });

  it("opens a shared filtered address with the names of its filters", async () => {
    renderView("/relations?entity=e1&kind=treats");

    await waitFor(() => expect(screen.getByRole("combobox", { name: "Entité" })).toHaveValue("prégabaline"));
    expect(relationsApi.listRelations).toHaveBeenCalledWith(50, 0, { entityId: "e1", kind: "treats" });
    expect(screen.getByRole("combobox", { name: "Type de relation" })).toHaveTextContent("Effet étudié");
    expect(searchApi.getSuggestions).not.toHaveBeenCalled();
    const exportMenu = screen.getByTestId("export");
    expect(exportMenu).toHaveTextContent("Exporter cette sélection");
    expect(JSON.parse(exportMenu.dataset.filters!)).toEqual({ entity_id: "e1", relation_kind: "treats" });
  });

  it("ignores a slow answer to filters that were replaced", async () => {
    const page = await vi.mocked(relationsApi.listRelations)();
    let answerFirst: (value: typeof page) => void = () => {};
    vi.mocked(relationsApi.listRelations)
      .mockImplementationOnce(() => new Promise((resolve) => { answerFirst = resolve; }))
      .mockResolvedValueOnce({ ...page, items: [], total: 0 });
    renderView();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Type de relation" }));
    fireEvent.click(await screen.findByRole("option", { name: "Prévention" }));
    expect(await screen.findByText("Aucune relation ne correspond à ces filtres")).toBeInTheDocument();
    await act(async () => answerFirst(page));

    expect(screen.queryByRole("link", { name: /prégabaline/ })).not.toBeInTheDocument();
  });

  it("does not flash the empty state before the first fetch resolves", () => {
    vi.mocked(relationsApi.listRelations).mockImplementation(() => new Promise(() => {}));

    renderView();

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.queryByText("Aucune relation")).not.toBeInTheDocument();
  });
});
