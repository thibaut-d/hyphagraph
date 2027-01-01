/**
 * Tests for ClaimDetailView component.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { ClaimDetailView } from "../ClaimDetailView";
import { ReportContext } from "../../components/report/reportContext";
import { NotificationProvider } from "../../notifications/NotificationContext";
import type { ExplanationRead, SourceContribution } from "../../api/explanations";
import type { EntityRead } from "../../types/entity";
import type { ClaimInference } from "../../types/inference";
import { ErrorCode, ParsedAppError } from "../../utils/errorHandler";
import * as entitiesApi from "../../api/entities";
import * as explanationsApi from "../../api/explanations";

vi.mock("../../api/explanations");
vi.mock("../../api/entities");

const translate = (
  key: string,
  defaultValueOrOptions?: string | { [key: string]: any },
  interpolation?: { [key: string]: any },
) => {
  if (typeof defaultValueOrOptions === "string") {
    let result = defaultValueOrOptions;
    if (interpolation && typeof interpolation === "object") {
      Object.keys(interpolation).forEach((k) => {
        result = result.replace(`{{${k}}}`, String(interpolation[k]));
      });
    }
    return result;
  }
  if (defaultValueOrOptions && typeof defaultValueOrOptions === "object") {
    let result = key;
    const fallback = defaultValueOrOptions.defaultValue;
    if (typeof fallback === "string") {
      result = fallback;
    }
    Object.keys(defaultValueOrOptions).forEach((k) => {
      if (k !== "defaultValue") {
        result = result.replace(`{{${k}}}`, String(defaultValueOrOptions[k]));
      }
    });
    return result;
  }
  return key;
};

const mockNavigate = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({ id: "entity-123", claimId: "claim-1" }),
  };
});

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: translate,
    i18n: { language: "en" },
  }),
  initReactI18next: { type: '3rdParty', init: () => {} },
}));

vi.mock("../../components/EvidenceTrace", () => ({
  EvidenceTrace: ({ sourceChain }: { sourceChain: SourceContribution[] }) => (
    <div data-testid="evidence-trace">Evidence count: {sourceChain.length}</div>
  ),
}));

const renderWithProviders = () =>
  render(
    <NotificationProvider>
      <BrowserRouter>
        <ClaimDetailView />
      </BrowserRouter>
    </NotificationProvider>,
  );

describe("ClaimDetailView", () => {
  const mockEntity: EntityRead = {
    id: "entity-123",
    slug: "paracetamol",
    summary: { en: "Common pain reliever" },
    created_at: "2025-01-01T00:00:00Z",
    updated_at: "2025-01-01T00:00:00Z",
    status: "confirmed",
  };

  const mockSourceChain: SourceContribution[] = [
    {
      source_id: "source-1",
      source_title: "Clinical Study 2020",
      source_authors: ["Dr. Smith"],
      source_year: 2020,
      source_kind: "clinical_trial",
      source_trust: 0.85,
      source_url: "https://example.com/study1",
      relation_id: "rel-1",
      relation_kind: "treats",
      relation_direction: "supports",
      relation_confidence: 0.9,
      relation_scope: {},
      statement_kind: "finding",
      evidence_weight: 0.77,
      contribution_percentage: 60,
    },
    {
      source_id: "source-2",
      source_title: "Meta-Analysis 2021",
      source_authors: ["Dr. Jones"],
      source_year: 2021,
      source_kind: "meta_analysis",
      source_trust: 0.92,
      source_url: "https://example.com/study2",
      relation_id: "rel-2",
      relation_kind: "treats",
      relation_direction: "supports",
      relation_confidence: 0.88,
      relation_scope: {},
      statement_kind: "finding",
      evidence_weight: 0.81,
      contribution_percentage: 40,
    },
  ];

  const mockClaim: ClaimInference = {
    claim_id: "claim-1",
    kind: "treats",
    participants: [
      { role_type: "agent", entity_id: "entity-123", entity_slug: "paracetamol" },
      { role_type: "target", entity_id: "entity-456", entity_slug: "pain" },
      { role_type: "condition", entity_id: "entity-789", entity_slug: "osteoarthritis" },
    ],
    comparators: [{ role_type: "control_group", entity_id: "entity-000", entity_slug: "placebo" }],
    comparator_category: "placebo" as const,
    score: 0.75,
    coverage: 1.5,
    confidence: 0.85,
    disagreement: 0.1,
    finding_count: 2,
    context_count: 1,
    source_count: 2,
    supporting_count: 2,
    contradicting_count: 0,
    neutral_count: 0,
    relation_ids: ["rel-1", "rel-2"],
  };

  const createMockExplanation = (overrides?: Partial<ExplanationRead>): ExplanationRead => ({
    entity_id: "entity-123",
    claim: mockClaim,
    score: 0.75,
    confidence: 0.85,
    disagreement: 0.1,
    summary: {
      source_count: 5,
      score: 0.75,
      direction: "strong_positive" as const,
      confidence_level: "high" as const,
      confidence_pct: 85,
      disagreement_level: "none" as const,
      claim_kind: "treats",
    },
    confidence_factors: [],
    source_chain: mockSourceChain,
    ...overrides,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(explanationsApi, "formatExplanationSummary").mockReturnValue(
      "This medication is highly effective for pain management.",
    );
  });

  it("shows loading message initially", () => {
    vi.spyOn(entitiesApi, "getEntity").mockImplementation(() => new Promise(() => {}));
    vi.spyOn(explanationsApi, "getExplanation").mockImplementation(() => new Promise(() => {}));

    renderWithProviders();

    expect(screen.getByText("Loading claim details...")).toBeInTheDocument();
  });

  it("shows error message when entity fetch fails", async () => {
    vi.spyOn(entitiesApi, "getEntity").mockRejectedValue(new Error("Entity not found"));
    vi.spyOn(explanationsApi, "getExplanation").mockResolvedValue(createMockExplanation());

    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(screen.getByText(/Entity not found/i)).toBeInTheDocument();
    });
  });

  it("moves an old link to the result's current address", async () => {
    vi.spyOn(entitiesApi, "getEntity").mockResolvedValue(mockEntity);
    vi.spyOn(explanationsApi, "getExplanation").mockResolvedValue(
      createMockExplanation({ claim: { ...mockClaim, claim_id: "claim-after-merge" } }),
    );
    renderWithProviders();
    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith("/entities/paracetamol/claims/claim-after-merge", {
        replace: true,
      }),
    );
  });

  it("offers the record when the result no longer exists", async () => {
    vi.spyOn(entitiesApi, "getEntity").mockResolvedValue(mockEntity);
    vi.spyOn(explanationsApi, "getExplanation").mockRejectedValue(
      new ParsedAppError({
        userMessage: "Claim not found for this entity",
        developerMessage: "Claim not found for this entity",
        code: ErrorCode.NOT_FOUND,
      }),
    );
    renderWithProviders();
    expect(await screen.findByRole("link", { name: "See the current results" })).toHaveAttribute(
      "href",
      "/entities/paracetamol",
    );
    expect(screen.queryByText(/Claim not found/)).not.toBeInTheDocument();
  });

  it("does not present a single pooled vote as unanimous agreement", async () => {
    vi.spyOn(entitiesApi, "getEntity").mockResolvedValue(mockEntity);
    vi.spyOn(explanationsApi, "getExplanation").mockResolvedValue(
      createMockExplanation({
        claim: { ...mockClaim, counted_studies: 1, review_count: 2, reviews_disagreeing: 1 },
        disagreement: 0,
      }),
    );
    renderWithProviders();
    expect(await screen.findByText("One vote in the calculation")).toBeInTheDocument();
    expect(screen.getByText("research.pooled")).toBeInTheDocument();
    expect(screen.queryByText(/disagreement: 0%/i)).not.toBeInTheDocument();
    expect(explanationsApi.formatExplanationSummary).toHaveBeenCalledWith(
      expect.anything(), expect.any(Function), 1,
    );
  });

  it("renders summary and evidence chain", async () => {
    vi.spyOn(entitiesApi, "getEntity").mockResolvedValue(mockEntity);
    vi.spyOn(explanationsApi, "getExplanation").mockResolvedValue(
      createMockExplanation({
        summary: {
          source_count: 2,
          score: 0.9,
          direction: "strong_positive" as const,
          confidence_level: "high" as const,
          confidence_pct: 90,
          disagreement_level: "none" as const,
          claim_kind: "treats",
        },
      }),
    );

    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("This medication is highly effective for pain management.")).toBeInTheDocument();
      expect(screen.getByTestId("evidence-trace")).toBeInTheDocument();
      expect(screen.getByText("Evidence count: 2")).toBeInTheDocument();
    });
  });

  it("shows strong consensus for high confidence from several sources without contradictions", async () => {
    vi.spyOn(entitiesApi, "getEntity").mockResolvedValue(mockEntity);
    vi.spyOn(explanationsApi, "getExplanation").mockResolvedValue(
      createMockExplanation({ confidence: 0.85, claim: { ...mockClaim, source_count: 3 } }),
    );

    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("Strong Consensus")).toBeInTheDocument();
    });
  });

  it("shows disputed status and contradiction counts", async () => {
    vi.spyOn(entitiesApi, "getEntity").mockResolvedValue(mockEntity);
    vi.spyOn(explanationsApi, "getExplanation").mockResolvedValue(
      createMockExplanation({
        contradictions: {
          supporting_sources: [mockSourceChain[0]],
          contradicting_sources: [mockSourceChain[1]],
          disagreement_score: 0.52,
        },
      }),
    );

    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("Disputed / Contradictory")).toBeInTheDocument();
      expect(screen.getByText("Contradictory Evidence")).toBeInTheDocument();
      expect(screen.getByText("Supporting: 1")).toBeInTheDocument();
      expect(screen.getByText("Contradicting: 1")).toBeInTheDocument();
    });
  });

  it("displays known limitations when confidence is low", async () => {
    vi.spyOn(entitiesApi, "getEntity").mockResolvedValue(mockEntity);
    vi.spyOn(explanationsApi, "getExplanation").mockResolvedValue(
      createMockExplanation({
        confidence: 0.35,
        source_chain: [mockSourceChain[0]],
      }),
    );

    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("Known Limitations")).toBeInTheDocument();
    });
  });

  it("titles the page with the claim, its comparator and its evidence counts", async () => {
    vi.spyOn(entitiesApi, "getEntity").mockResolvedValue(mockEntity);
    vi.spyOn(explanationsApi, "getExplanation").mockResolvedValue(createMockExplanation());

    renderWithProviders();

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 1, name: "paracetamol treats pain — in osteoarthritis" }),
      ).toBeInTheDocument();
      expect(screen.getByText("vs placebo · 2 finding(s) from 2 source(s)")).toBeInTheDocument();
    });
    expect(explanationsApi.getExplanation).toHaveBeenCalledWith("entity-123", "claim-1");
  });

  it("explains that context statements are not counted", async () => {
    vi.spyOn(entitiesApi, "getEntity").mockResolvedValue(mockEntity);
    vi.spyOn(explanationsApi, "getExplanation").mockResolvedValue(createMockExplanation());

    renderWithProviders();

    await waitFor(() => {
      expect(
        screen.getByText(
          "1 statement(s) from introductions or methods are listed but not counted in the score.",
        ),
      ).toBeInTheDocument();
    });
  });

  it("never calls a single source a consensus", async () => {
    vi.spyOn(entitiesApi, "getEntity").mockResolvedValue(mockEntity);
    vi.spyOn(explanationsApi, "getExplanation").mockResolvedValue(
      createMockExplanation({ confidence: 0.85, claim: { ...mockClaim, source_count: 1 } }),
    );

    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByText("Weak Evidence")).toBeInTheDocument();
    });
    expect(screen.queryByText("Strong Consensus")).not.toBeInTheDocument();
  });

  it("opens a report about this very claim from an assistant's link", async () => {
    window.history.pushState({}, "", "/entities/paracetamol/claims/claim-1?report=ai");
    vi.spyOn(entitiesApi, "getEntity").mockResolvedValue(mockEntity);
    vi.spyOn(explanationsApi, "getExplanation").mockResolvedValue(createMockExplanation());
    const open = vi.fn();
    render(
      <ReportContext.Provider value={open}>
        <NotificationProvider>
          <BrowserRouter>
            <ClaimDetailView />
          </BrowserRouter>
        </NotificationProvider>
      </ReportContext.Provider>,
    );
    await waitFor(() => expect(open).toHaveBeenCalledOnce());
    expect(open).toHaveBeenCalledWith(
      { type: "finding", id: "paracetamol/claim-1", title: expect.stringMatching(/paracetamol/i) },
      "ai_assisted",
    );
    expect(window.location.search).toBe("");
  });
});
