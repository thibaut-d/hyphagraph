import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BrowserRouter } from "react-router";

import { InferenceBlock } from "../InferenceBlock";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    i18n: { language: "en" },
    t: (
      key: string,
      defaultValueOrOptions?: string | { defaultValue?: string; [key: string]: unknown },
    ) => {
      if (typeof defaultValueOrOptions === "string") {
        return defaultValueOrOptions;
      }
      if (defaultValueOrOptions && typeof defaultValueOrOptions === "object") {
        let result = defaultValueOrOptions.defaultValue || key;
        Object.entries(defaultValueOrOptions).forEach(([field, value]) => {
          if (field !== "defaultValue") {
            result = result.replace(`{{${field}}}`, String(value));
          }
        });
        return result;
      }
      return key;
    },
  }),
}));

describe("InferenceBlock", () => {
  it("renders the evidence-reading guidance and labeled score semantics", () => {
    const mockInference = {
      entity_id: "entity-123",
      claim_inferences: [
        {
          claim_id: "claim-1",
          kind: "treats",
          participants: [
            { role_type: "agent", entity_id: "drug-1", entity_slug: "aspirin" },
            { role_type: "target", entity_id: "condition-1", entity_slug: "migraine" },
          ],
          comparators: [{ role_type: "control_group", entity_id: "placebo-1", entity_slug: "placebo" }],
          comparator_category: "active" as const,
          score: 0.62,
          coverage: 2.4,
          confidence: 0.83,
          disagreement: 0.12,
          finding_count: 4,
          context_count: 1,
          source_count: 3,
          supporting_count: 3,
          contradicting_count: 0,
          neutral_count: 1,
          relation_ids: ["rel-1"],
        },
      ],
      relations_by_kind: {
        treats: [
          {
            id: "rel-1",
            source_id: "source-1",
            kind: "treats",
            direction: "supports",
            confidence: 0.88,
            notes: "Observed in adult migraine cohorts",
            scope: { population: "adults" },
            roles: [
              { id: "role-1", relation_revision_id: "rev-1", entity_id: "drug-1", entity_slug: "aspirin", role_type: "subject" },
              { id: "role-2", relation_revision_id: "rev-1", entity_id: "condition-1", entity_slug: "migraine", role_type: "object" },
            ],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            status: "confirmed" as const,
          },
        ],
      },
    };

    render(
      <BrowserRouter>
        <InferenceBlock inference={mockInference} />
      </BrowserRouter>,
    );

    expect(screen.getByText("Computed Reading of the Evidence")).toBeInTheDocument();
    expect(
      screen.getByText(/computed reading of the evidence, not an unquestionable conclusion/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Introduction and method statements are shown but not counted/i)).toBeInTheDocument();
    expect(screen.getByText(/the score does not measure effect size/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "aspirin treats migraine" })).toBeInTheDocument();
    expect(screen.getByText("vs placebo")).toBeInTheDocument();
    expect(screen.getByText("More contradicting evidence")).toBeInTheDocument();
    expect(screen.getByText("Mixed or limited signal")).toBeInTheDocument();
    expect(screen.getByText("More supporting evidence")).toBeInTheDocument();
    expect(screen.getByText("3 supporting · 1 neutral · 0 contradicting")).toBeInTheDocument();
    expect(screen.getByText("3 source(s)")).toBeInTheDocument();
    expect(screen.getByText("1 context statement(s), not counted")).toBeInTheDocument();
    expect(screen.getByText("83% confidence")).toBeInTheDocument();
    expect(screen.getByText("12% disagreement")).toBeInTheDocument();
  });

  it("renders source evidence as readable relation statements with context and source links", () => {
    const mockInference = {
      entity_id: "entity-123",
      claim_inferences: [
        {
          claim_id: "claim-2",
          kind: "treats",
          participants: [
            { role_type: "agent", entity_id: "drug-1", entity_slug: "aspirin" },
            { role_type: "target", entity_id: "condition-1", entity_slug: "migraine" },
          ],
          comparators: [{ role_type: "control_group", entity_id: "placebo-1", entity_slug: "placebo" }],
          comparator_category: "active" as const,
          score: 0.62,
          coverage: 2.4,
          confidence: 0.83,
          disagreement: 0.12,
          finding_count: 4,
          context_count: 1,
          source_count: 3,
          supporting_count: 3,
          contradicting_count: 0,
          neutral_count: 1,
          relation_ids: ["rel-1"],
        },
      ],
      relations_by_kind: {
        effect: [
          {
            id: "rel-1",
            source_id: "source-1",
            kind: "effect",
            direction: "positive",
            confidence: 0.8,
            scope: { population: "adults" },
            notes: "Pain reduction observed within 24 hours",
            roles: [
              { id: "role-1", relation_revision_id: "rev-1", entity_id: "drug-1", entity_slug: "aspirin", role_type: "subject" },
              { id: "role-2", relation_revision_id: "rev-1", entity_id: "outcome-1", entity_slug: "pain relief", role_type: "object" },
            ],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            status: "confirmed" as const,
          },
        ],
      },
    };

    render(
      <BrowserRouter>
        <InferenceBlock inference={mockInference} />
      </BrowserRouter>,
    );

    expect(
      screen.getByText(/These source-backed relations are the evidence the computed reading is built from/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Supports")).toBeInTheDocument();
    expect(screen.getByText("Evidence confidence: 80%")).toBeInTheDocument();
    expect(screen.getByText("aspirin effect pain relief")).toBeInTheDocument();
    expect(screen.getByText(/Population: adults/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open source evidence/i })).toHaveAttribute(
      "href",
      "/sources/source-1",
    );
    expect(screen.getByRole("link", { name: /view detail/i })).toHaveAttribute(
      "href",
      "/entities/entity-123/claims/claim-2",
    );
  });

  it("handles null inference gracefully", () => {
    render(
      <BrowserRouter>
        <InferenceBlock inference={null} />
      </BrowserRouter>,
    );

    expect(screen.queryByText(/source evidence/i)).not.toBeInTheDocument();
  });
  it("lists roll-up claims with their per-part breakdown", () => {
    const claim = {
      claim_id: "rollup-1",
      kind: "treats",
      participants: [
        { role_type: "agent", entity_id: "d", entity_slug: "exercise-therapy" },
        { role_type: "target", entity_id: "p", entity_slug: "low-back-pain" },
      ],
      comparators: [],
      comparator_category: "unspecified" as const,
      score: 0.4, coverage: 2, confidence: 0.8, disagreement: 0.3, finding_count: 3, context_count: 0,
      source_count: 3, supporting_count: 2, contradicting_count: 1, neutral_count: 0, relation_ids: [],
      breakdown: [
        { component: "direct" as const, entity_id: "p", entity_slug: "low-back-pain", qualifiers: [], score: 1,
          finding_count: 1, source_count: 1, supporting_count: 1, contradicting_count: 0, neutral_count: 0 },
        { component: "subtype" as const, entity_id: "c", entity_slug: "acute-low-back-pain", qualifiers: [], score: -1,
          finding_count: 1, source_count: 1, supporting_count: 0, contradicting_count: 1, neutral_count: 0 },
      ],
    };
    render(
      <BrowserRouter>
        <InferenceBlock inference={{ entity_id: "p", claim_inferences: [], rollup_claims: [claim], relations_by_kind: {} }} />
      </BrowserRouter>,
    );
    expect(screen.getByText("Including subtypes and subgroups")).toBeInTheDocument();
    expect(screen.getByText(/low back pain itself/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "acute low back pain (subtype)" })).toHaveAttribute(
      "href", "/entities/acute-low-back-pain",
    );
    expect(screen.getByText("0 supporting · 0 neutral · 1 contradicting")).toBeInTheDocument();
  });
});
