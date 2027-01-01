import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

import { WatchView } from "../WatchView";
import * as watchApi from "../../api/watch";

const notify = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
vi.mock("../../notifications/NotificationContext", () => ({ useNotification: () => notify }));
vi.mock("../../api/watch", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/watch")>()),
  listWatchPublications: vi.fn(),
  listWatchReadings: vi.fn(),
  searchWatchSubjects: vi.fn(),
}));
vi.mock("react-i18next", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-i18next")>();
  const { default: fr } = await import("../../i18n/fr.json");
  const instance = actual.getI18n?.() ?? (await import("i18next")).default.createInstance();
  await instance.init({ lng: "fr", resources: { fr: { translation: fr } }, interpolation: { escapeValue: false } });
  const t = instance.getFixedT("fr");
  return { ...actual, useTranslation: () => ({ t, i18n: instance }) };
});

const fibro: watchApi.WatchChosenSubject = {
  id: "e1", slug: "fibromyalgia", display_names: { fr: "fibromyalgie", en: "fibromyalgia" }, narrower: [],
};
const person = (slug: string, role_type: string, fr: string) => ({
  entity_id: slug, role_type, entity_slug: slug, display_names: { fr },
});
const statement = [person("cannabidiol", "agent", "cannabidiol"), person("fibromyalgia", "target", "fibromyalgie")];
const source = (id: string, pubmed_date: string | null, extra = {}) => ({
  id, title: `Étude ${id}`, year: 2026, journal: "Pain", study_design: "trial", pubmed_date, ...extra,
});
const finding = (id: string, directions: Record<string, number>, kind = "treats") => ({
  kind, participants: statement, directions,
  relation_ids: Object.values(directions).flatMap((n, i) => Array.from({ length: n }, (_, k) => `${id}-${i}${k}`)),
});
const page = (items: watchApi.WatchPublication[], total = items.length) => ({
  subjects: [fibro], since: "2026-10-01", items, total, limit: 20, offset: 0,
});
const noReading = { ...page([]), items: [], change_total: 0 };

let address = "";
function Address() {
  const { pathname, search } = useLocation();
  address = pathname + search;
  return null;
}
function renderView(at = "/watch?subjects=fibromyalgia") {
  return render(<MemoryRouter initialEntries={[at]}><WatchView /><Address /></MemoryRouter>);
}
const filtersOf = (mock: unknown) => vi.mocked(mock as typeof watchApi.listWatchPublications).mock.lastCall![0];

describe("WatchView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(watchApi.listWatchPublications).mockResolvedValue(page([
      { source: source("A", "2026-12-30"), findings: [
        finding("m", { supports: 2, contradicts: 1 }), finding("s", { neutral: 1 }, "measures"), finding("h", { supports: 1 }, "prevents"),
      ] },
      { source: source("B", "2026-11-02"), findings: [] },
      { source: source("C", null, { study_design: "withdrawn", publication_notice: { status: "retracted" } }), findings: [finding("c", { supports: 1 })] },
    ]));
    vi.mocked(watchApi.listWatchReadings).mockResolvedValue({
      ...noReading, total: 1, change_total: 1,
      items: [{ source: source("R", "2015-01-01"), changes: [{
        relation_id: "r1", kind: "treats", participants: statement,
        previous_direction: "contradicts", direction: "neutral", changed_at: "2026-12-31T23:30:00Z",
      }] }],
    });
    vi.mocked(watchApi.searchWatchSubjects).mockResolvedValue([]);
  });

  it("groups publications by month and keeps opposite directions visible", async () => {
    renderView();
    expect(await screen.findByRole("link", { name: "Étude A" })).toHaveAttribute("href", "/sources/A");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "décembre 2026", "novembre 2026", "Date précise inconnue",
    ]);
    const first = screen.getByRole("link", { name: "Étude A" }).closest("li")!;
    expect(within(first).getByText("30 décembre 2026 · Pain · Essai")).toBeInTheDocument();
    expect(within(first).getByText("Appuie ce lien")).toBeInTheDocument();
    expect(within(first).getByText("× 2")).toBeInTheDocument();
    expect(within(first).getByText("Va contre ce lien")).toBeInTheDocument();
    expect(within(first).getByRole("link", { name: "cannabidiol · mesure de\u00a0: fibromyalgie" })).toHaveAttribute("href", "/relations/s-00");
    expect(within(first).queryByText("cannabidiol · prévention de : fibromyalgie")).not.toBeInTheDocument();
    fireEvent.click(within(first).getByRole("button", { name: "Voir 1 autre résultat" }));
    expect(within(first).getByText("cannabidiol · prévention de : fibromyalgie")).toBeInTheDocument();
    expect(screen.getByText("Aucun résultat extrait.")).toBeInTheDocument();
    expect(screen.getByText("2026 · Pain")).toBeInTheDocument();
    expect(screen.getByText("Étude rétractée")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("Invalid Date");
  });

  it("reads the whole selection from the address and names the subject", async () => {
    renderView("/watch?subjects=fibromyalgia,cannabidiol&link=all&months=6&design=trial&view=readings");
    expect(await screen.findByText("Va contre ce lien")).toBeInTheDocument();
    expect(filtersOf(watchApi.listWatchReadings)).toEqual({
      subjects: ["fibromyalgia", "cannabidiol"], link: "all", narrower: true, months: 6, design: "trial",
    });
    expect(screen.getByRole("button", { name: "Fibromyalgie" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Reliés dans un même résultat" })).toBeChecked();
    expect(screen.getByRole("tab", { name: "Lectures modifiées 1" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Publications 3" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "cannabidiol · effet étudié sur\u00a0: fibromyalgie" })).toHaveAttribute("href", "/relations/r1");
  });

  it("explains corrections first, and never dates a study by its correction", async () => {
    renderView("/watch?subjects=fibromyalgia&view=readings");
    const study = await screen.findByRole("link", { name: "Étude R" });
    const note = screen.getByText(/^Une lecture modifiée corrige/);
    expect(note.compareDocumentPosition(study) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^Corrigées en (décembre 2026|janvier 2027)$/);
    const item = within(study.closest("li")!);
    expect(item.getByText("2026 · Pain · Essai")).toBeInTheDocument();
    expect(item.getByText(/^Lecture corrigée le (31 décembre 2026|1 janvier 2027)$/)).toBeInTheDocument();
  });

  it("ignores values the address cannot hold", async () => {
    renderView("/watch?months=5&design=nope&link=x&view=y");
    await screen.findByRole("link", { name: "Étude A" });
    expect(filtersOf(watchApi.listWatchPublications)).toEqual({ subjects: [], link: "any", narrower: true, months: 3, design: "" });
  });

  it("adds a subject found by another of its names, then removes it", async () => {
    vi.mocked(watchApi.searchWatchSubjects).mockImplementation(async (text) => (text === "cbd" ? [{
      id: "e2", slug: "cannabidiol", display_names: { fr: "cannabidiol" }, category: { fr: "Médicaments" }, matched: "CBD", recent_count: 41,
    }] : []));
    renderView();
    const input = screen.getByRole("combobox", { name: "Sujets" });
    act(() => input.focus());
    fireEvent.change(input, { target: { value: "cbd" } });
    const option = await screen.findByRole("option", { name: /Cannabidiol/ });
    expect(option).toHaveTextContent("Médicaments · aussi « CBD »");
    expect(option).toHaveTextContent("41 en 2 ans");
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(address).toBe("/watch?subjects=fibromyalgia%2Ccannabidiol"));
    expect(screen.getByRole("button", { name: "Cannabidiol" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Reliés dans un même résultat" }));
    await waitFor(() => expect(address).toContain("link=all"));
    fireEvent.keyDown(input, { key: "Backspace" });
    await waitFor(() => expect(address).toBe("/watch?subjects=fibromyalgia"));
  });

  it("keeps what is typed when the list arrives meanwhile", async () => {
    let arrive: (value: ReturnType<typeof page>) => void = () => undefined;
    vi.mocked(watchApi.listWatchPublications).mockReturnValue(new Promise((resolve) => { arrive = resolve; }));
    renderView();
    const input = screen.getByRole("combobox", { name: "Sujets" });
    act(() => input.focus());
    fireEvent.change(input, { target: { value: "migr" } });
    await act(async () => arrive(page([{ source: source("A", "2026-12-30"), findings: [] }])));
    await screen.findByRole("link", { name: "Étude A" });
    expect(input).toHaveValue("migr");
  });

  it("names the subtypes covered and can leave them out, in the address too", async () => {
    const narrower = ["fa", "ea", "da", "ca", "ba", "aa", "cannabidiol"].map((slug) => ({ id: slug, slug, display_names: { fr: slug } }));
    vi.mocked(watchApi.listWatchPublications).mockResolvedValue({
      ...page([{ source: source("A", "2026-12-30"), findings: [] }]), subjects: [{ ...fibro, narrower }],
    });
    renderView("/watch?subjects=fibromyalgia,cannabidiol");
    // A subtype already chosen on its own is not announced twice.
    const box = await screen.findByRole("checkbox", { name: "Inclure les 6 sous-sujets" });
    expect(box).toBeChecked();
    expect(screen.getByText(/^Aa, Ba, Ca, Da, Ea/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "et 1 autre" }));
    expect(screen.getByText(/^Aa, Ba, Ca, Da, Ea, Fa/)).toBeInTheDocument();
    fireEvent.click(box);
    await waitFor(() => expect(address).toContain("narrower=no"));
    expect(filtersOf(watchApi.listWatchPublications).narrower).toBe(false);
    expect(box).toBeInTheDocument();
    expect(box).not.toBeChecked();
    expect(screen.queryByText(/^Aa, Ba, Ca/)).not.toBeInTheDocument();
  });

  it("shares the address with one button", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { clipboard: { writeText } }));
    renderView();
    fireEvent.click(screen.getByRole("button", { name: "Partager" }));
    await waitFor(() => expect(notify.showSuccess).toHaveBeenCalledWith("Lien copié"));
    expect(writeText).toHaveBeenCalledWith(window.location.href);
    writeText.mockRejectedValue(new Error("no"));
    fireEvent.click(screen.getByRole("button", { name: "Partager" }));
    await waitFor(() => expect(notify.showError).toHaveBeenCalled());
    vi.unstubAllGlobals();
  });

  it("offers the shortest longer period that has something", async () => {
    vi.mocked(watchApi.listWatchPublications).mockImplementation(async ({ months }) => page([], { 1: 0, 3: 0, 6: 0, 12: 7, 24: 30 }[months]));
    renderView();
    fireEvent.click(await screen.findByRole("button", { name: "Sur 1 an : 7" }));
    await waitFor(() => expect(address).toContain("months=12"));
  });

  it("says which subject is unknown instead of showing an empty list", async () => {
    vi.mocked(watchApi.listWatchPublications).mockRejectedValue(
      Object.assign(new Error("Entity not found"), { code: "ENTITY_NOT_FOUND", context: { entity_id: "nope" } }),
    );
    renderView("/watch?subjects=nope");
    expect(await screen.findByText("Le sujet « nope » n’existe plus. Retirez-le pour voir les autres.")).toBeInTheDocument();
    expect(screen.queryByText("Aucune publication sur cette période.")).not.toBeInTheDocument();
  });

  it("loads the next page without repeating a source, and drops late answers", async () => {
    vi.mocked(watchApi.listWatchPublications)
      .mockResolvedValueOnce(page([{ source: source("A", "2026-12-30"), findings: [] }], 2))
      .mockResolvedValueOnce(page([
        { source: source("A", "2026-12-30"), findings: [] }, { source: source("Z", "2026-12-01"), findings: [] },
      ], 2));
    renderView();
    fireEvent.click(await screen.findByRole("button", { name: "Charger plus" }));
    await screen.findByRole("link", { name: "Étude Z" });
    expect(screen.getAllByRole("link", { name: "Étude A" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Charger plus" })).not.toBeInTheDocument();

    let late: (value: ReturnType<typeof page>) => void = () => undefined;
    vi.mocked(watchApi.listWatchPublications)
      .mockReturnValueOnce(new Promise((resolve) => { late = resolve; }))
      .mockResolvedValueOnce(page([{ source: source("N", "2026-12-02"), findings: [] }]));
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Période" }));
    fireEvent.click(await screen.findByRole("option", { name: "6 mois" }));
    await waitFor(() => expect(address).toContain("months=6"));
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Période" }));
    fireEvent.click(await screen.findByRole("option", { name: "1 mois" }));
    await screen.findByRole("link", { name: "Étude N" });
    await act(async () => late(page([{ source: source("L", "2026-12-03"), findings: [] }])));
    expect(screen.queryByRole("link", { name: "Étude L" })).not.toBeInTheDocument();
  });
});
