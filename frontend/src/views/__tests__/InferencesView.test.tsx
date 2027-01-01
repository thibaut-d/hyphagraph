import type { ClaimInference } from "../../types/inference";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import InferencesView from "../InferencesView";
import * as entitiesApi from "../../api/entities";
import * as inferencesApi from "../../api/inferences";

vi.mock("../../api/entities");
vi.mock("../../api/inferences");

vi.mock("../../components/ScrollToTop", () => ({
  ScrollToTop: () => null,
}));

vi.mock("../../hooks/useInfiniteScroll", () => ({
  useInfiniteScroll: () => ({ current: null }),
}));

function renderView() {
  return render(
    <MemoryRouter initialEntries={["/inferences"]}>
      <InferencesView />
    </MemoryRouter>,
  );
}

function claim(
  claimId: string,
  kind: string,
  agent: string,
  target: string,
  overrides: Partial<ClaimInference>,
): ClaimInference {
  return {
    claim_id: claimId,
    kind,
    participants: [
      { role_type: "agent", entity_id: `${agent}-id`, entity_slug: agent },
      { role_type: "target", entity_id: `${target}-id`, entity_slug: target },
    ],
    comparators: [],
    comparator_category: "unspecified" as const,
    score: null,
    coverage: 1,
    confidence: 0,
    disagreement: 0,
    finding_count: 0,
    context_count: 0,
    source_count: 1,
    supporting_count: 0,
    contradicting_count: 0,
    neutral_count: 0,
    relation_ids: [],
    ...overrides,
  };
}

describe("InferencesView", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(entitiesApi.listEntities).mockResolvedValue({
      items: [
        {
          id: "entity-1",
          slug: "aspirin",
          summary: { en: "Analgesic" },
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          status: "confirmed",
        },
        {
          id: "entity-2",
          slug: "ibuprofen",
          summary: { en: "NSAID" },
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          status: "confirmed",
        },
      ],
      total: 2,
      limit: 20,
      offset: 0,
    });
  });

  it("shows loading instead of zero counts until the first readings arrive", async () => {
    vi.mocked(inferencesApi.getInferenceForEntity).mockReturnValue(new Promise(() => {}));
    renderView();
    expect(await screen.findByText("Loading entity index...")).toBeInTheDocument();
    const summary = screen.getByRole("region", { name: "Index summary" });
    expect(within(summary).getAllByText("…")).toHaveLength(4);
    expect(screen.queryByText(/rows built/)).toBeNull();
  });

  it("renders a dense inference index with explicit columns and detail links", async () => {
    vi.mocked(inferencesApi.getInferenceForEntity)
      .mockResolvedValueOnce({
        entity_id: "entity-1",
        claim_inferences: [
          claim("claim-a", "treats", "aspirin", "pain", { score: 0.7, confidence: 0.9, disagreement: 0.1, finding_count: 2 }),
        ],
      } as any)
      .mockResolvedValueOnce({
        entity_id: "entity-2",
        claim_inferences: [
          claim("claim-b", "causes", "ibuprofen", "nausea", { score: -0.6, confidence: 0.75, disagreement: 0.42, finding_count: 4 }),
        ],
      } as any);

    renderView();

    expect(await screen.findByRole("heading", { name: "Inference Index" })).toBeInTheDocument();
    expect(screen.getAllByText("Score direction").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Findings")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("aspirin")).toBeInTheDocument();
      expect(screen.getByText("ibuprofen")).toBeInTheDocument();
      expect(screen.getByText("aspirin treats pain")).toBeInTheDocument();
      expect(screen.getByText("ibuprofen causes nausea")).toBeInTheDocument();
    });

    expect(screen.getByText("Support-leaning")).toBeInTheDocument();
    expect(screen.getByText("Contradiction-leaning")).toBeInTheDocument();
    const detailLinks = screen.getAllByRole("link", { name: "View detail" });
    expect(detailLinks[0]).toHaveAttribute("href", "/entities/aspirin/claims/claim-a");
    expect(detailLinks[1]).toHaveAttribute("href", "/entities/ibuprofen/claims/claim-b");
  });

  it("filters the index by relation type and search term", async () => {
    const user = userEvent.setup();

    vi.mocked(inferencesApi.getInferenceForEntity)
      .mockResolvedValueOnce({
        entity_id: "entity-1",
        claim_inferences: [
          claim("claim-a", "treats", "aspirin", "pain", { score: 0.7, confidence: 0.9, disagreement: 0.1, finding_count: 2 }),
        ],
      } as any)
      .mockResolvedValueOnce({
        entity_id: "entity-2",
        claim_inferences: [
          claim("claim-b", "causes", "ibuprofen", "nausea", { score: -0.2, confidence: 0.55, disagreement: 0.15, finding_count: 1 }),
        ],
      } as any);

    renderView();

    await screen.findByText("aspirin");

    await user.type(screen.getByLabelText("Search entity or claim"), "ibu");

    await waitFor(() => {
      expect(screen.getByText("ibuprofen")).toBeInTheDocument();
      expect(screen.queryByText("aspirin")).not.toBeInTheDocument();
    });

    await user.clear(screen.getByLabelText("Search entity or claim"));
    await user.click(screen.getByLabelText("Relation type"));
    await user.click(screen.getByRole("option", { name: "treats" }));

    await waitFor(() => {
      expect(screen.getByText("aspirin")).toBeInTheDocument();
      expect(screen.queryByText("ibuprofen")).not.toBeInTheDocument();
    });
  });

  it("shows an explicit entity-level error strip and retries failed entities", async () => {
    const user = userEvent.setup();

    vi.mocked(inferencesApi.getInferenceForEntity)
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce({
        entity_id: "entity-2",
        claim_inferences: [],
      } as any)
      .mockResolvedValueOnce({
        entity_id: "entity-1",
        claim_inferences: [
          claim("claim-a", "treats", "aspirin", "pain", { score: 0.7, confidence: 0.9, disagreement: 0.1, finding_count: 2 }),
        ],
      } as any);

    renderView();

    expect(await screen.findByText(/Some entities could not load inferences/i)).toBeInTheDocument();
    expect(screen.getByText("aspirin: Failed to load inferences")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByText("aspirin treats pain")).toBeInTheDocument();
    });

    expect(inferencesApi.getInferenceForEntity).toHaveBeenCalledTimes(3);
  });

  it("shows readings in steps of 100 rows", async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 150 }, (_, i) =>
      claim(`claim-${i}`, "treats", "aspirin", `target-${i}`, { score: 0.5, confidence: 0.5 }),
    );
    vi.mocked(inferencesApi.getInferenceForEntity)
      .mockResolvedValueOnce({ entity_id: "entity-1", claim_inferences: many } as any)
      .mockResolvedValueOnce({ entity_id: "entity-2", claim_inferences: [] } as any);

    renderView();

    expect(await screen.findByText("aspirin treats target 99")).toBeInTheDocument();
    expect(screen.queryByText("aspirin treats target 100")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /show more readings/i }));
    expect(screen.getByText("aspirin treats target 149")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /show more readings/i })).not.toBeInTheDocument();
  });
});
