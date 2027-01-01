import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

import { HomeView } from "../HomeView";
// The home page loads this page lazily. Load it here, outside the timed queries.
import "../../components/research/PracticeGuide";
import { saveHomeReading } from "../../components/research/homeReading";
import { studyTopics } from "../../components/research/studyReading";
import { studyPriority } from "../../components/research/questionOrder";
import { studySubject } from "../../components/research/studySubject";
import * as entitiesApi from "../../api/entities";
import * as sourcesApi from "../../api/sources";
import * as relationsApi from "../../api/relations";
import { getSuggestions } from "../../api/search";
import { readings } from "../../components/research/practiceReadings.json";
import { listEntityTerms } from "../../api/entityTerms";

vi.mock("../../api/entities");
vi.mock("../../api/sources");
vi.mock("../../api/relations");
vi.mock("../../api/search", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../api/search")>(),
  getSuggestions: vi.fn(),
}));
vi.mock("../../api/entityTerms", () => ({ listEntityTerms: vi.fn(async () => []) }));
vi.mock("../../api/physicianExamples", () => ({ listPhysicianExamples: async () => [] }));
const authState = vi.hoisted(() => ({ user: null as null | { id?: string; is_superuser: boolean }, loading: false }));
vi.mock("../../auth/AuthContext", () => ({ useAuthContext: () => authState }));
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
      i18n: { language: "en" },
      t: (_key: string, fallback?: string | Record<string, unknown>) => {
        if (typeof fallback === "string") {
          return fallback;
        }
        return _key;
      },
    }),
  };
});

function SearchLocation() {
  return <span data-testid="search-url">{useLocation().search}</span>;
}

function renderView(path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <HomeView />
      <SearchLocation />
    </MemoryRouter>,
  );
}

describe("HomeView", () => {
  beforeEach(() => {
    authState.user = null;
    authState.loading = false;
    localStorage.clear();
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

  it("opens clinical questions by default, keeps an explicit researcher choice and switches back", async () => {
    const { slug, entity } = studyTopics()[0];
    vi.mocked(entitiesApi.listEntities).mockResolvedValue({
      items: [{ slug, id: entity, status: "confirmed", created_at: "", updated_at: "" }],
      total: 1, limit: 6, offset: 0,
    });
    const { container } = renderView();
    const tab = (name: string) => screen.getByRole("tab", { name: "journeys." + name });
    expect(await screen.findByText("Assess the patient")).toBeVisible();
    expect(tab("physician")).toHaveAttribute("aria-selected", "true");
    fireEvent.click(tab("research"));
    expect(await screen.findByText("Explore the knowledge graph")).toBeVisible();
    fireEvent.click(tab("physician"));
    fireEvent.click(await screen.findByRole("link", { name: "Fibromyalgia" }));
    await waitFor(() => expect(container.querySelector("[data-clinical-list]")).toBeVisible());
    expect(screen.getByText(/questions · Practical relevance/)).toBeVisible();
    const rows = container.querySelectorAll("[data-question]");
    expect(rows[0]).toHaveAttribute("data-question", "consultation-08");
    expect(rows[1]).toHaveAttribute("data-question", "fibromyalgia-suicidal-thoughts");
  });

  it("waits for the account before choosing a home reading", async () => {
    saveHomeReading("reader", "research");
    authState.loading = true;
    const view = renderView();
    expect(screen.queryByRole("tab")).toBeNull();
    authState.user = { id: "reader", is_superuser: false };
    authState.loading = false;
    view.rerender(<MemoryRouter><HomeView /></MemoryRouter>);
    expect(await screen.findByRole("tab", { name: "journeys.research", selected: true })).toBeVisible();
  });

  it("states the promise on the landing page only", async () => {
    const { container, unmount } = renderView("/?mode=physician");
    await screen.findByRole("tab", { name: "journeys.physician", selected: true });
    const promise = container.querySelector("[data-home-promise]");
    expect(promise).not.toBeNull();
    expect(promise!.querySelector('a[href="/about"]')).not.toBeNull();
    unmount();
    const theme = renderView("/?mode=physician&area=fibromyalgia");
    await screen.findByRole("tab", { name: "journeys.physician", selected: true });
    expect(theme.container.querySelector("[data-home-promise]")).toBeNull();
  });

  it("keeps an explicit physician link even with a researcher preference", async () => {
    saveHomeReading("reader", "research");
    authState.user = { id: "reader", is_superuser: false };
    renderView("/?mode=physician");
    expect(await screen.findByRole("tab", { name: "journeys.physician", selected: true })).toBeVisible();
  });

  it("offers both readings if the account setting cannot be read", async () => {
    authState.user = { id: "reader", is_superuser: false };
    vi.spyOn(localStorage, "getItem").mockReturnValueOnce("unknown");
    renderView();
    expect(screen.getByRole("alert")).toHaveTextContent("settings.home_reading_load_error");
    fireEvent.click(screen.getByRole("link", { name: "journeys.physician" }));
    expect(await screen.findByRole("tab", { name: "journeys.physician", selected: true })).toBeVisible();
  });

  it.each(["utm_source=analgesia", "lang=fr"])("still applies the home setting with %s", async (query) => {
    renderView("/?" + query);
    expect(await screen.findByRole("tab", { name: "journeys.physician", selected: true })).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: "journeys.research" }));
    expect(screen.getByRole("tab", { name: "journeys.research", selected: true })).toBeVisible();
  });

  it.each(["goal=graph&first=need", "area=fibromyalgia"])("opens the clinical list from an old physician switch with %s", async (origin) => {
    const { slug, entity } = studyTopics()[0];
    vi.mocked(entitiesApi.listEntities).mockResolvedValue({
      items: [{ slug, id: entity, status: "confirmed", created_at: "", updated_at: "" }],
      total: 1, limit: 1, offset: 0,
    });
    const { container } = renderView("/?topic=fibromyalgia&" + origin + "&mode=physician");
    expect(await screen.findByRole("heading", { name: "Fibromyalgia" })).toBeVisible();
    expect(container.querySelector("[data-question]")).toHaveAttribute("data-question", "consultation-08");
  });

  it.each(["catalog=migraine", "q=ab"])("stays in research after clearing %s", async (query) => {
    const { slug, entity } = studyTopics()[0];
    vi.mocked(entitiesApi.listEntities).mockResolvedValue({
      items: [{ slug, id: entity, status: "confirmed", created_at: "", updated_at: "" }],
      total: 1, limit: 6, offset: 0,
    });
    renderView("/?" + query);
    if (query.startsWith("catalog")) fireEvent.click(await screen.findByText(/physicianFind.browseMore/));
    else fireEvent.click(await screen.findByRole("button", { name: "Clear search" }));
    expect(await screen.findByText("Explore the knowledge graph")).toBeVisible();
    expect(screen.getByRole("tab", { name: "journeys.research", selected: true })).toBeVisible();
  });

  it.each(["/?mode=research", "/?mode=physician"])("introduces needs before showing the complete catalogue in the current mode at %s", async (path) => {
    const studies = studyTopics();
    // Popularity differs from the compilation order, including a newer topic in the six.
    const favourites = studies.slice(-6);

    vi.mocked(entitiesApi.listEntities).mockResolvedValue({
      items: favourites.map(({ slug, entity }) => ({
        slug, id: entity, status: "confirmed", created_at: "", updated_at: "",
      })),
      total: studies.length, limit: 6, offset: 0,
    });
    renderView(path);
    const research = path === "/?mode=research";
    const toggle = await screen.findByText(research ? /physicianFind.browseMore/ : /Detailed study catalogue/);
    const panel = toggle.closest("details")!;
    expect(panel.open).toBe(false);
    expect(screen.getByText("By topic")).toBeVisible();
    expect(screen.getByText("By need")).toBeVisible();
    for(const study of favourites) expect(screen.queryByText(study.question.en)).toBeNull();
    fireEvent.click(toggle);
    expect(panel.open).toBe(true);
    const links = panel.querySelectorAll("a[href]");
    expect(links).toHaveLength(studies.length);
    const displayed = research ? studies : [...studies].sort(
      (a, b) => studyPriority(a.slug).priority - studyPriority(b.slug).priority,
    );
    for (const [index, study] of displayed.entries()) {
      const link = links[index];
      const target = research ? "/?topic=" + study.slug + "&catalog=&view=question"
        : "/?mode=physician&topic=" + study.slug + "&catalog=";
      expect(link).toHaveAttribute("href", target);
      const label = studySubject(study.slug, "en")!;
      expect(link).toHaveTextContent(label);
      expect(link).toHaveTextContent(study.question.en);
      if (index === 0 || index === studies.length - 1) {
        expect(link).toHaveAccessibleName(label + " " + study.question.en);
      }
    }
    for (const study of favourites) {
      expect(screen.getAllByText(study.question.en)).toHaveLength(1);
      expect(within(panel).getByText(study.question.en)).toBeVisible();
    }
    fireEvent.click(toggle);
    vi.mocked(getSuggestions).mockResolvedValue({ query: "migraine", suggestions: [] });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "migraine" } });
    await waitFor(() => expect(getSuggestions).toHaveBeenCalledWith("migraine", ["entity"], 12));
    expect(screen.queryByText(/physicianFind.browseMore|Detailed study catalogue/)).toBeNull();
    expect(screen.getByRole("tab", {
      name: research ? "journeys.research" : "journeys.physician", selected: true,
    })).toBeVisible();
  });

  it.each(["/", "/?mode=physician"])("filters all questions including popular topics and restores the catalogue at %s", async (path) => {
    const studies = studyTopics();
    const favourites = studies.slice(0, 6);
    vi.mocked(entitiesApi.listEntities).mockResolvedValue({
      items: favourites.map(({ slug, entity }) => ({
        slug, id: entity, status: "confirmed", created_at: "", updated_at: "",
      })),
      total: studies.length, limit: 6, offset: 0,
    });
    const base = path + (path === "/" ? "?" : "&");
    renderView(base + "catalog=migraine");
    const panel = (await screen.findByText(path === "/" ? /physicianFind.browseMore/ : /Detailed study catalogue/)).closest("details")!;
    const list = within(panel);
    const input = list.getByRole("textbox");
    const filter = (value: string) => fireEvent.change(input, { target: { value } });
    const slugs = () => Array.from(panel.querySelectorAll("a[href]"),(link) =>
      new URL(link.getAttribute("href")!, "https://example.test").searchParams.get("topic"));
    expect(panel.open).toBe(true);
    expect(input).toHaveValue("migraine");
    expect(slugs()).toContain("atogepant");
    expect(slugs()).not.toContain("exercise-therapy");
    const requests = vi.mocked(entitiesApi.listEntities).mock.calls.length;
    filter("migraine erenumab");
    expect(slugs()).toContain("erenumab");
    filter("fibromyalgie");
    expect(slugs()).toContain("exercise-therapy");
    expect(slugs()).toContain("fibromyalgia");
    expect(screen.getByText(favourites[0].question.en)).toBeVisible();
    filter("TMD");
    expect(slugs()).toEqual(expect.arrayContaining(["temporomandibular-disorder", "maximum-mouth-opening", "occlusal-splints"]));
    const question = studies.find((s) => s.slug === "occlusal-splints")!;
    expect(list.getByText(question.question.en).closest("a")).toHaveAttribute("href",
      base + "topic=occlusal-splints&catalog=TMD" + (path === "/" ? "&view=question" : ""));
    filter("zzzzzz");
    expect(list.getByRole("status")).toHaveTextContent("physicianFind.noneFiltered");
    expect(slugs()).toEqual([]);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(slugs()).toHaveLength(studies.length);
    filter("Érénumab");
    expect(slugs()).toContain("erenumab");
    fireEvent.click(list.getByRole("button", { name: "physicianFind.clearFilter" }));
    expect(input).toHaveValue("");
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(entitiesApi.listEntities).toHaveBeenCalledTimes(requests);
  });

  it.each(["catalog=SII+pr%C3%A9valence", "area=bowel&goal=understanding&facet=epidemiology", "q=SII+pr%C3%A9valence"])(
    "keeps the IBS question distinct from the broader general population concept via %s",
    async (origin) => {
      const study = studyTopics().find(({ slug }) => slug === "general-population")!;
      vi.mocked(entitiesApi.listEntities).mockResolvedValue({
        items: [{ slug: study.slug, id: study.entity, status: "confirmed", created_at: "", updated_at: "" }],
        total: 1, limit: 6, offset: 0,
      });
      vi.mocked(getSuggestions).mockResolvedValue({
        query: "SII prévalence",
        suggestions: [{ id: study.entity, type: "entity", label: "General population concept" }],
      });
      renderView("/?" + origin);
      const question = await screen.findByText(study.question.en);
      expect(question.closest("a")).toHaveAttribute("href", "/?topic=general-population&" + origin + "&view=question");
      if (origin.startsWith("q=")) {
        const concept = await screen.findByText("General population concept");
        expect(concept.closest("a")).toHaveAttribute("href", "/?topic=" + study.entity + "&" + origin);
      }
    },
  );

  it.each(["fr", "en"] as const)("keeps long %s questions searchable without concept requests", async (lang) => {
    const card = readings.find((c) => c.id === "regional-pain-explain")!;
    const query = card.question[lang];
    expect(Array.from(query).length).toBeGreaterThan(100);
    vi.mocked(entitiesApi.listEntities).mockResolvedValue({ items: [], total: 1, limit: 1, offset: 0 });
    const { container } = renderView("/?mode=physician&clinicalLevel=general&q=" + encodeURIComponent(query));
    const row = () => container.querySelector('[data-question="regional-pain-explain"]');
    await waitFor(() => expect(row()).toBeVisible());
    expect(screen.getByRole("searchbox")).toHaveValue(query);
    expect(getSuggestions).not.toHaveBeenCalled();
    expect(entitiesApi.listEntities).not.toHaveBeenCalledWith(expect.objectContaining({ search: query }));
  });

  it.each(["VR", "vr"])("finds %s locally without requesting suggestions", async (query) => {
    const { container } = renderView("/?mode=physician&q=" + query);
    await waitFor(() => expect(container.querySelector(
      '[data-practice-search] [data-question="chronic-pain-child-vr-blood-draw"]',
    )).toBeVisible());
    expect(getSuggestions).not.toHaveBeenCalled();
  });

  it.each(["/?mode=physician&q=AB", "/?q=VR"])("keeps other short searches unchanged at %s", async (path) => {
    const { container } = renderView(path);
    const search = new URLSearchParams(path.split("?")[1]).get("q");
    await waitFor(() => expect(entitiesApi.listEntities).toHaveBeenCalledWith(expect.objectContaining({ search })));
    expect(container.querySelector("[data-practice-search]")).not.toBeInTheDocument();
    expect(getSuggestions).not.toHaveBeenCalled();
  });

  it("keeps the complete 100-code-point prefix for suggestions", async () => {
    const query = "a".repeat(99) + "🔎";
    vi.mocked(getSuggestions).mockResolvedValue({ query, suggestions: [] });
    renderView("/?q=" + encodeURIComponent(query));
    await waitFor(() => expect(getSuggestions).toHaveBeenCalledWith(query, ["entity"], 12));
  });

  it("only adds a search to the address after confirmation and clears it on reset", async () => {
    vi.mocked(getSuggestions).mockResolvedValue({ query: "DN4", suggestions: [] });
    renderView("/?mode=physician");
    const box = screen.getByRole("searchbox");
    fireEvent.change(box, { target: { value: "DN4" } });
    await waitFor(() => expect(getSuggestions).toHaveBeenCalledWith("DN4", ["entity"], 12));
    const url = screen.getByTestId("search-url");
    expect(url).not.toHaveTextContent("q=");
    fireEvent.submit(screen.getByRole("search"));
    await waitFor(() => expect(url).toHaveTextContent("q=DN4"));
    fireEvent.change(box, { target: { value: "" } });
    await waitFor(() => expect(url).not.toHaveTextContent("q="));
  });

  it("keeps a topic selected before search debounce completes", async () => {
    const {slug,entity}=studyTopics()[0];
    vi.mocked(entitiesApi.listEntities).mockResolvedValue({
      items:[{slug, id:entity,status:"confirmed",created_at:"",updated_at:""}],
      total:1,limit:6,offset:0,
    });
    const {container}=renderView("/?area=fibromyalgia");
    await screen.findByText("Starting questions");
    const box=screen.getByRole("searchbox");
    fireEvent.change(box,{target:{value:"migraine"}});
    fireEvent.click(container.querySelector('a[href*="area=migraine"]')!);
    expect(box).toHaveValue("");
    expect(container.querySelector('a[href*="area=migraine"][href*="goal=treatments"]')).toBeVisible();
  });

  it("puts the clinical decision before all study outcomes, including the rewritten ones", async () => {
    const { slug, entity } = studyTopics()[0];
    vi.mocked(entitiesApi.listEntities).mockResolvedValue({
      items: [{ slug, id: entity, status: "confirmed", created_at: "", updated_at: "" }],
      total: 1, limit: 6, offset: 0,
    });
    const {container} = renderView("/?mode=physician&area=fibromyalgia&goal=impact&facet=physical-function");
    const clinical = await screen.findByText(/Does exercise help in fibromyalgia/);
    expect(clinical).toBeVisible();
    const question = await screen.findByText(/What can a woman with fibromyalgia expect/);
    expect(question).not.toBeVisible();
    expect(question.closest("a")).toHaveAttribute("href", "/?mode=physician&topic=maximal-strength&area=fibromyalgia&goal=impact&facet=physical-function");
    expect(container.textContent).not.toContain("maximum strength in women");
    const detail = container.querySelector("details[data-study-details]")!;
    const precise = detail.querySelector("a[href*='topic=center-of-pressure-mediolateral-sway']")!;
    expect(precise).not.toBeVisible();
    fireEvent.click(detail.querySelector("summary")!);
    expect(precise).toBeVisible();
    expect(question).toBeVisible();
  });

  const firstPath = "/?mode=physician&goal=consultation&facet=consultation-08";

  it("opens FiRST without concept names and restores them on return", async () => {
    const { slug, entity } = studyTopics()[0];
    vi.mocked(entitiesApi.listEntities).mockResolvedValue({
      items: [{ slug, id: entity, status: "confirmed", created_at: "", updated_at: "" }],
      total: 1, limit: 1, offset: 0,
    });
    const { container } = renderView(firstPath);
    await waitFor(() => expect(container.querySelector('[data-consultation="consultation-08"]')).toBeVisible());
    expect(listEntityTerms).not.toHaveBeenCalled();
    fireEvent.click(within(container.querySelector<HTMLElement>("[data-discovery]")!).getByText("Home"));
    await waitFor(() => expect(listEntityTerms).toHaveBeenCalledWith(entity));
  });

  it.each([false, true])("guards direct consultation access when unavailable (failure %s)", async (failed) => {
    if (failed) vi.mocked(entitiesApi.listEntities).mockRejectedValue(new Error("offline"));
    const { container } = renderView(firstPath);
    expect(await screen.findByText(failed ? "research.problem" : /No data yet/)).toBeVisible();
    expect(container.querySelector("[data-consultation]")).toBeNull();
  });

  it("does not advertise local questions on an empty physician graph", async () => {
    renderView("/?mode=physician");
    expect(await screen.findByText(/No data yet/)).toBeVisible();
    expect(screen.queryByText(/physicianFind.browseMore/)).toBeNull();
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
    expect(screen.getByRole("link", { name: /patients and families/i })).toHaveAttribute("href", "/about/patients");
  });

  it("keeps the review queue as the first action for administrators", async () => {
    authState.user = { is_superuser: true };
    renderView();
    await screen.findByText(/No data yet/);
    expect(screen.getByRole("button", { name: /review new evidence/i })).toBeInTheDocument();
    authState.user = null;
  });
});
