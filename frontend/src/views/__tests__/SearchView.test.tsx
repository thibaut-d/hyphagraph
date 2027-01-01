import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";

import { SearchView } from "../SearchView";
import { NotificationProvider } from "../../notifications/NotificationContext";
import * as searchApi from "../../api/search";
import { ErrorCode } from "../../utils/errorHandler";

vi.mock("../../api/search");
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key: string, defaultValue?: string) => defaultValue ?? _key,
  }),
  initReactI18next: { type: '3rdParty', init: () => {} },
}));

const showError = vi.fn();

vi.mock("../../notifications/NotificationContext", () => ({
  NotificationProvider: ({ children }: { children: ReactNode }) => children,
  useNotification: () => ({
    showError,
    showInfo: vi.fn(),
    showSuccess: vi.fn(),
    showWarning: vi.fn(),
  }),
}));

describe("SearchView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("offers a clinical search with the same terms when the corpus has no result", async () => {
    vi.mocked(searchApi.search).mockResolvedValue({
      query: "pieds qui brûlent", results: [], total: 0, entity_count: 0,
      source_count: 0, relation_count: 0, limit: 20, offset: 0, equivalents: [],
    });
    render(<MemoryRouter initialEntries={["/search?q=pieds+qui+br%C3%BBlent"]}>
      <SearchView />
    </MemoryRouter>);
    await waitFor(() => expect(searchApi.search).toHaveBeenCalled());
    expect(await screen.findByRole("link", { name: /Search clinical questions/ }))
      .toHaveAttribute("href", "/?mode=physician&q=pieds+qui+br%C3%BBlent");
  });

  it("tells the reader which recorded names were also searched", async () => {
    vi.mocked(searchApi.search).mockResolvedValue({
      query: "fibromyalgie", results: [], total: 0, entity_count: 0, source_count: 0,
      relation_count: 0, limit: 20, offset: 0,
      equivalents: [{ term: "fibromyalgie", names: ["fibromyalgia"] }],
    });
    const { container } = render(<MemoryRouter initialEntries={["/search?q=fibromyalgie"]}>
      <SearchView />
    </MemoryRouter>);
    await waitFor(() =>
      expect(container.querySelector("[data-search-equivalents]")).toHaveTextContent(/also searched/),
    );
  });

  it("asks for excerpts in the reader's language and names any other language", async () => {
    const entity = { type: "entity" as const, title: "x", slug: "x" };
    vi.mocked(searchApi.search).mockResolvedValue({
      query: "x", total: 2, entity_count: 2, source_count: 0, relation_count: 0, limit: 20, offset: 0,
      equivalents: [],
      results: [
        { ...entity, id: "1", snippet: "Chronic condition", snippet_language: "en" },
        { ...entity, id: "2", snippet: "Chronische Erkrankung", snippet_language: "de" },
      ],
    });
    render(<MemoryRouter initialEntries={["/search?q=x"]}><SearchView /></MemoryRouter>);
    const own = await screen.findByText("Chronic condition");
    expect(own.parentElement).toHaveTextContent("Why it matched: Chronic condition");
    const other = screen.getByText("Chronische Erkrankung");
    expect(other).toHaveAttribute("lang", "de");
    expect(other.parentElement).toHaveTextContent("Why it matched (in {{language}})");
    expect(searchApi.search).toHaveBeenCalledWith(expect.objectContaining({ language: "en" }));
  });

  it("renders the parsed backend error message inline", async () => {
    vi.spyOn(searchApi, "search").mockRejectedValue({
      code: ErrorCode.RATE_LIMIT_EXCEEDED,
      message: "Too many requests. Please try again later.",
      details: "Rate limit exceeded for search",
    });

    render(
      <NotificationProvider>
        <MemoryRouter initialEntries={["/search"]}>
          <SearchView />
        </MemoryRouter>
      </NotificationProvider>,
    );

    fireEvent.change(
      screen.getByLabelText("Search entities, sources, relations..."),
      { target: { value: "aspirin" } },
    );

    await waitFor(() => {
      expect(
        screen.getByText("Too many requests. Please try again later."),
      ).toBeInTheDocument();
    });

    expect(showError).toHaveBeenCalled();
  });

  it("routes relation results to the exact source evidence row and preserves relation detail access", async () => {
    vi.spyOn(searchApi, "search").mockResolvedValue({
      query: "aspirin",
      total: 1,
      limit: 20,
      offset: 0,
      entity_count: 0,
      source_count: 0,
      relation_count: 1,
      equivalents: [{ term: "aspirine", names: ["aspirin"] }],
      results: [
        {
          id: "rel-1",
          type: "relation",
          title: "treats",
          snippet: "Aspirin treats headache",
          source_id: "src-1",
          entity_ids: ["entity-1", "entity-2"],
          direction: "supports",
        },
      ],
    });

    render(
      <NotificationProvider>
        <MemoryRouter initialEntries={["/search"]}>
          <SearchView />
        </MemoryRouter>
      </NotificationProvider>,
    );

    fireEvent.change(
      screen.getByLabelText("Search entities, sources, relations..."),
      { target: { value: "aspirin" } },
    );

    await waitFor(() => {
      expect(screen.getByRole("link", { name: "treats" })).toHaveAttribute(
        "href",
        "/sources/src-1?relation=rel-1#relation-rel-1",
      );
    });

    expect(screen.getByRole("link", { name: "Relation details" })).toHaveAttribute(
      "href",
      "/relations/rel-1",
    );
  });
});
