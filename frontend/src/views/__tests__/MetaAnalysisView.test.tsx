import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MetaAnalysisView } from "../MetaAnalysisView";
import { listSources } from "../../api/sources";
import { computeMetaAnalysis, LEFT_OUT_REASONS } from "../../api/workshop";
import type { Dossier } from "../../api/workshop";
import fr from "../../i18n/fr.json";
import { resultOf, twoStudies } from "../../test/dossier";
import { changeStudy } from "../../utils/dossier";
import { downloadText } from "../../utils/downloadText";

vi.mock("../../notifications/NotificationContext", () => ({
  useNotification: () => ({ showSuccess: () => undefined, showError: () => undefined }),
}));
vi.mock("../../utils/downloadText", () => ({ downloadText: vi.fn() }));
vi.mock("../../api/sources", () => ({ listSources: vi.fn() }));
vi.mock("../../api/workshop", async (original) => ({
  ...(await original<typeof import("../../api/workshop")>()), computeMetaAnalysis: vi.fn(),
}));
vi.mock("react-i18next", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-i18next")>();
  const { default: words } = await import("../../i18n/fr.json");
  const instance = (await import("i18next")).default.createInstance();
  await instance.init({ lng: "fr", resources: { fr: { translation: words } }, interpolation: { escapeValue: false } });
  const t = instance.getFixedT("fr");
  return { ...actual, useTranslation: () => ({ t, i18n: instance }) };
});

const words = fr.metaAnalysis;
const KEY = "workshop.dossier";

function show(step: string, dossier?: Dossier, unsaved = true) {
  if (dossier) sessionStorage.setItem(KEY, JSON.stringify({ dossier, unsaved }));
  return render(<MemoryRouter initialEntries={[`/meta-analysis?step=${step}`]}><MetaAnalysisView /></MemoryRouter>);
}
const kept = (): Dossier => JSON.parse(sessionStorage.getItem(KEY)!).dossier;
const sent = () => vi.mocked(computeMetaAnalysis).mock.lastCall![0];

describe("MetaAnalysisView", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.mocked(computeMetaAnalysis).mockResolvedValue(resultOf());
  });

  it("warns that the dossier stays in the tab", () => {
    show("question");
    expect(screen.getByText("Votre dossier reste dans cet onglet. Exportez-le pour le garder.")).toBeInTheDocument();
  });

  it("keeps the question, and a search with its date", () => {
    show("question");
    fireEvent.change(screen.getByLabelText(words.question.intervention), { target: { value: "Piscine" } });
    fireEvent.click(screen.getByText(words.search.add));
    fireEvent.change(screen.getByLabelText(words.search.results), { target: { value: "12" } });
    const day = screen.getByLabelText(words.search.day);
    fireEvent.change(day, { target: { value: "" } });
    fireEvent.blur(day);
    expect(kept().question.intervention).toBe("Piscine");
    expect(kept().searches).toEqual([{ database: "PubMed", query: "", day: expect.stringMatching(/^\d{4}-\d\d-\d\d$/), results: 12 }]);
  });

  it("adds a publication from AlgiaGraph with its identity and no figure", async () => {
    vi.mocked(listSources).mockResolvedValue({
      total: 1, limit: 12, offset: 0, items: [{
        id: "11111111-1111-4111-8111-111111111111", created_at: "", kind: "study", title: "Aquatic exercise", status: "confirmed",
        authors: ["Hans Lund"], year: 2008, url: "https://pubmed.ncbi.nlm.nih.gov/18311794/",
      }],
    });
    show("studies");
    fireEvent.change(screen.getByLabelText(words.studies.find), { target: { value: "aquatic" } });
    fireEvent.click(await screen.findByText("Aquatic exercise"));
    expect(listSources).toHaveBeenLastCalledWith({ search: "aquatic", sort: "relevance", limit: 12 });
    expect(kept().studies[0]).toMatchObject({
      label: "Lund 2008", title: "Aquatic exercise", study_design: null, pmid: "18311794", source_id: "11111111-1111-4111-8111-111111111111", decision: "pending", figures: null,
    });
  });

  it.each([["meta_analysis", "Méta-analyse"], ["systematic_review", "Revue systématique"], ["review", "Revue"], ["trial", "Essai"]])(
    "names the type before and after adding, and warns about what gathers studies: %s", async (study_design, name) => {
      vi.mocked(listSources).mockResolvedValue({
        total: 1, limit: 12, offset: 0, items: [{
          id: "11111111-1111-4111-8111-111111111111", created_at: "", kind: "study", title: "Aquatic exercise", status: "confirmed",
          authors: ["Julia Bidonde"], year: 2014, url: "https://example.org", source_metadata: { study_design },
        }],
      });
      show("studies");
      fireEvent.change(screen.getByLabelText(words.studies.find), { target: { value: "aquatic" } });
      expect(await screen.findByText(`${name} · Julia Bidonde · 2014`)).toBeInTheDocument();
      fireEvent.click(screen.getByText("Aquatic exercise"));
      const card = within(screen.getByRole("article", { name: "Bidonde 2014" }));
      expect(card.getByText("Aquatic exercise")).toBeInTheDocument();
      expect(card.getByText(new RegExp(`^${name} · `))).toBeInTheDocument();
      const warned = study_design === "trial" ? 0 : 1;
      expect(card.queryAllByText(words.studies.gathers)).toHaveLength(warned);
      fireEvent.click(card.getByRole("button", { name: words.decision.included }));
      expect(card.queryAllByText(words.studies.gathers)).toHaveLength(warned);
      fireEvent.click(card.getByRole("button", { name: words.decision.excluded }));
      expect(card.queryByText(words.studies.gathers)).toBeNull();
    },
  );

  it("asks for a reason before excluding a study", () => {
    show("studies", twoStudies());
    const card = within(screen.getByRole("article", { name: "Lund 2008" }));
    fireEvent.click(card.getByRole("button", { name: words.decision.excluded }));
    expect(kept().studies[0].decision).toBe("included");
    expect(card.getByRole("button", { name: words.studies.exclude })).toBeDisabled();
    const reason = card.getByLabelText(words.studies.reason);
    fireEvent.change(reason, { target: { value: "Autre comparateur" } });
    fireEvent.click(card.getByRole("button", { name: words.studies.exclude }));
    expect(kept().studies[0]).toMatchObject({ decision: "excluded", reason: "Autre comparateur" });
    fireEvent.change(card.getByLabelText(words.studies.reason), { target: { value: " " } });
    fireEvent.blur(card.getByLabelText(words.studies.reason));
    expect(kept().studies[0].reason).toBe("Autre comparateur");
    expect(card.getByLabelText(words.studies.reason)).toHaveValue("Autre comparateur");
  });

  it("records an exclusion whose reason was typed without pressing the button", () => {
    show("studies", twoStudies());
    const card = within(screen.getByRole("article", { name: "Lund 2008" }));
    fireEvent.click(card.getByRole("button", { name: words.decision.excluded }));
    fireEvent.change(card.getByLabelText(words.studies.reason), { target: { value: "Autre comparateur" } });
    fireEvent.blur(card.getByLabelText(words.studies.reason));
    expect(kept().studies[0]).toMatchObject({ decision: "excluded", reason: "Autre comparateur" });
  });

  it("offers to declare two studies with one identifier as the same trial", () => {
    show("studies", changeStudy(twoStudies({ registry: "NCT01" }), "assar-2020", { registry: "NCT01" }));
    fireEvent.click(screen.getByText(words.studies.repeat_confirm));
    expect(kept().studies[1].same_trial_as).toBe("lund-2008");
  });

  it("records 2,5 as 2.5, and keeps an unreadable entry visible but out of the dossier", () => {
    show("figures", twoStudies({ figures: null }));
    const mean = screen.getByLabelText(`Moyenne, ${words.figures.group_a}`);
    fireEvent.change(mean, { target: { value: "2,5" } });
    expect(kept().studies[0].figures?.intervention.mean).toBe(2.5);
    fireEvent.change(mean, { target: { value: "2,5,1" } });
    expect(mean).toHaveValue("2,5,1");
    expect(screen.getByText(words.number.unreadable)).toBeInTheDocument();
    expect(kept().studies[0].figures?.intervention.mean).toBeNull();
  });

  it("gives back an unreadable entry after leaving the step, until another dossier takes the place", () => {
    show("figures", twoStudies({ figures: null }), false);
    const field = () => screen.getByLabelText(`Moyenne, ${words.figures.group_a}`);
    fireEvent.change(field(), { target: { value: "2,5 (1,2)" } });
    fireEvent.click(screen.getByText(words.previous));
    fireEvent.click(screen.getByText(words.next));
    expect(field()).toHaveValue("2,5 (1,2)");
    expect(screen.getByText(words.number.unreadable)).toBeInTheDocument();
    fireEvent.change(field(), { target: { value: "2,5" } });
    fireEvent.click(screen.getByText(words.previous));
    fireEvent.click(screen.getByText(words.next));
    expect(field()).toHaveValue("2,5");
  });

  it("forgets an unreadable entry with its study", () => {
    show("figures", twoStudies({ figures: null }));
    fireEvent.change(screen.getByLabelText(`Moyenne, ${words.figures.group_a}`), { target: { value: "2,5 (1,2)" } });
    fireEvent.click(screen.getByText(words.previous));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const card = within(screen.getByRole("article", { name: "Lund 2008" }));
    fireEvent.click(card.getByText(words.studies.details));
    fireEvent.click(card.getByText(words.studies.delete));
    fireEvent.change(screen.getByLabelText(words.studies.by_hand), { target: { value: "Lund 2008" } });
    fireEvent.click(screen.getByText(words.studies.add));
    fireEvent.click(within(screen.getByRole("article", { name: "Lund 2008" })).getByRole("button", { name: words.decision.included }));
    fireEvent.click(screen.getByText(words.next));
    expect(screen.getByLabelText(`Moyenne, ${words.figures.group_a}`)).toHaveValue("");
  });

  it("keeps an unreadable count with its own search when another one is deleted", () => {
    const search = { database: "PubMed", query: "", day: "2026-12-31", results: null };
    show("question", { ...twoStudies(), searches: [search, { ...search, database: "Embase" }] });
    fireEvent.change(screen.getAllByLabelText(words.search.results)[1], { target: { value: "env. 12" } });
    fireEvent.click(screen.getAllByRole("button", { name: /1/ }).find((b) => b.getAttribute("aria-label")?.includes("1"))!);
    expect(screen.getAllByLabelText(words.search.results).map((field) => (field as HTMLInputElement).value)).toEqual(["env. 12"]);
  });

  it("shows the difference before treatment even with two studies", async () => {
    show("result", twoStudies());
    expect(await screen.findByRole("heading", { name: words.result.start_gap })).toBeInTheDocument();
    expect(screen.getAllByText("0,25")).toHaveLength(2);
    expect(screen.queryByText(words.result.without)).toBeNull();
  });

  it("refuses a file that is too large without reading it", async () => {
    show("question", twoStudies(), false);
    const text = vi.fn();
    await act(async () => {
      fireEvent.change(screen.getByTestId("dossier-file"), { target: { files: [{ name: "x.json", size: 10_000_001, text }] } });
    });
    expect(text).not.toHaveBeenCalled();
    expect(screen.getByText(/Ce fichier est trop volumineux/)).toBeInTheDocument();
  });

  it("shows the result, both intervals and the imposed warning", async () => {
    show("result", twoStudies());
    expect(await screen.findByTestId("combined")).toHaveTextContent("−0,32");
    expect(screen.getAllByText(/\[−0,56 ; −0,09\]/).length).toBeGreaterThan(0);
    expect(screen.getByText("[−0,59 ; −0,06]")).toBeInTheDocument();
    expect(screen.getByText("Ce résultat sert à explorer. Le risque de biais et la certitude ne sont pas évalués.")).toBeInTheDocument();
  });

  it.each(LEFT_OUT_REASONS)("shows a study left out with its reason: %s", async (reason) => {
    vi.mocked(computeMetaAnalysis).mockResolvedValue(resultOf({
      effects: [], combined: null, refusal: "too_few", without: [], left_out: [{ key: "lund-2008", reason }],
    }));
    show("result", { ...twoStudies(), removed: reason === "removed" ? ["lund-2008"] : [] });
    expect(await screen.findByText(words.left_out[reason])).toBeInTheDocument();
    expect(screen.getByText("Lund 2008")).toBeInTheDocument();
  });

  it("shows no combined figure when a trial is counted twice", async () => {
    vi.mocked(computeMetaAnalysis).mockResolvedValue(resultOf({
      combined: null, refusal: "same_trial_twice", repeated: ["lund-2008", "assar-2020"], without: [],
    }));
    show("result", twoStudies());
    expect(await screen.findByText(/Un même essai est compté plusieurs fois.*Lund 2008, Assar 2020/)).toBeInTheDocument();
    expect(screen.queryByTestId("combined")).toBeNull();
  });

  it("takes a study out of the calculation, and puts it back", async () => {
    show("result", twoStudies());
    fireEvent.click(await screen.findByLabelText("Compter Lund 2008 dans le calcul"));
    await waitFor(() => expect(sent().removed).toEqual(["lund-2008"]));
    const box = screen.getByLabelText("Compter Lund 2008 dans le calcul");
    expect(box).not.toBeChecked();
    expect(screen.getByText(words.left_out.removed)).toBeInTheDocument();
    fireEvent.click(box);
    expect(kept().removed).toEqual([]);
  });

  it("keeps the line of a study put back while the calculation runs", async () => {
    vi.mocked(computeMetaAnalysis).mockResolvedValue(resultOf({
      effects: resultOf().effects.slice(1), left_out: [{ key: "lund-2008", reason: "removed" }],
    }));
    show("result", { ...twoStudies(), removed: ["lund-2008"] });
    const box = await screen.findByLabelText("Compter Lund 2008 dans le calcul");
    vi.mocked(computeMetaAnalysis).mockReturnValue(new Promise(() => undefined));
    fireEvent.click(box);
    expect(screen.getByLabelText("Compter Lund 2008 dans le calcul")).toBe(box);
    expect(box).toBeChecked();
    expect(screen.queryByText(words.left_out.removed)).toBeNull();
  });

  it("does not compute again when only the name changes", async () => {
    show("result", twoStudies());
    await screen.findByTestId("combined");
    const calls = vi.mocked(computeMetaAnalysis).mock.calls.length;
    fireEvent.change(screen.getByLabelText(words.name), { target: { value: "Autre nom" } });
    expect(kept().name).toBe("Autre nom");
    expect(vi.mocked(computeMetaAnalysis).mock.calls.length).toBe(calls);
    expect(screen.getByText(words.export_csv)).toBeEnabled();
  });

  it("favours neither group when the combined difference is zero", async () => {
    vi.mocked(computeMetaAnalysis).mockResolvedValue(resultOf({
      combined: { ...resultOf().combined!, value: 0, cautious_high: 0.5 },
    }));
    show("result", twoStudies());
    await screen.findByTestId("combined");
    expect(screen.queryByText(/penche vers :/)).toBeNull();
    expect(screen.getByText(/ne penche vers aucun des deux groupes/)).toBeInTheDocument();
  });

  it("warns about a repeat between counted studies even when an excluded one comes first", async () => {
    let dossier = changeStudy(twoStudies({ pmid: "1" }), "lund-2008", { decision: "excluded", reason: "Doublon" });
    dossier = changeStudy(dossier, "assar-2020", { pmid: "1" });
    dossier = { ...dossier, studies: [...dossier.studies, { ...dossier.studies[1], key: "third", label: "Troisième" }] };
    const effect = resultOf().effects[1];
    vi.mocked(computeMetaAnalysis).mockResolvedValue(resultOf({ effects: [effect, { ...effect, key: "third" }] }));
    show("result", dossier);
    expect(await screen.findByText(/portent le même identifiant : Assar 2020, Troisième/)).toBeInTheDocument();
  });

  it("shows an error, not an old result, when the calculation fails", async () => {
    show("result", twoStudies());
    await screen.findByTestId("combined");
    vi.mocked(computeMetaAnalysis).mockRejectedValue(new Error("down"));
    fireEvent.click(screen.getByLabelText("Compter Lund 2008 dans le calcul"));
    expect(await screen.findByText(words.result.failed)).toBeInTheDocument();
    expect(screen.queryByTestId("combined")).toBeNull();
  });

  it("says how many studies still await a decision", async () => {
    vi.mocked(computeMetaAnalysis).mockResolvedValue(resultOf({ pending: 3 }));
    show("result", twoStudies());
    expect(await screen.findByText("3 études attendent encore une décision.")).toBeInTheDocument();
  });

  it("exports the whole dossier, then keeps it when an unusable file is opened", async () => {
    show("question", twoStudies(), false);
    fireEvent.click(screen.getByText(words.export));
    expect(JSON.parse(vi.mocked(downloadText).mock.lastCall![0])).toEqual(twoStudies());
    await act(async () => {
      fireEvent.change(screen.getByTestId("dossier-file"), { target: { files: [{ name: "x.json", text: () => Promise.resolve("{") }] } });
    });
    expect(await screen.findByText(words.problem.not_json)).toBeInTheDocument();
    expect(screen.getByLabelText(words.name)).toHaveValue("Piscine ou terre");
  });

  it("never claims that a treatment works", () => {
    expect(JSON.stringify(words)).not.toMatch(/efficace|prouvé|significati/i);
  });
});
