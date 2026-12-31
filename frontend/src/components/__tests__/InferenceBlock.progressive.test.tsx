/**
 * Long claim lists render progressively, but contradicting or disputed claims
 * are always shown (contradictions must never be hidden).
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { InferenceBlock } from "../InferenceBlock";
import type { ClaimInference, InferenceRead } from "../../types/inference";
import type { RelationRead } from "../../types/relation";

function claim(index: number, overrides: Partial<ClaimInference> = {}): ClaimInference {
  return {
    claim_id: `claim-${index}`,
    kind: "treats",
    participants: [
      { role_type: "agent", entity_id: `drug-${index}`, entity_slug: `drug-${index}` },
      { role_type: "target", entity_id: "pain", entity_slug: "pain" },
    ],
    comparators: [],
    comparator_category: null,
    score: 0.6,
    coverage: 1,
    confidence: 0.7,
    disagreement: 0,
    finding_count: 100 - index,
    context_count: 0,
    source_count: 1,
    supporting_count: 1,
    contradicting_count: 0,
    neutral_count: 0,
    relation_ids: [],
    ...overrides,
  } as ClaimInference;
}

function relation(index: number): RelationRead {
  return {
    id: `rel-${index}`,
    source_id: "source-1",
    kind: "treats",
    direction: "supports",
    confidence: 0.8,
    roles: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    status: "confirmed",
  } as unknown as RelationRead;
}

function renderBlock(claims: ClaimInference[], relations: RelationRead[] = []) {
  const inference = {
    entity_id: "fibromyalgia",
    claim_inferences: claims,
    relations_by_kind: relations.length ? { treats: relations } : {},
  } as unknown as InferenceRead;
  render(
    <MemoryRouter>
      <InferenceBlock inference={inference} currentEntitySlug="fibromyalgia" />
    </MemoryRouter>,
  );
}

// Text queries: role queries are slow on these large trees. The test i18n mock
// returns templates without interpolation, hence the {{...}} in the texts.
const claimCards = () => screen.getAllByText("View detail");
const showMore = () => screen.queryByText(/^Show \{\{count\}\} more/);

describe("InferenceBlock progressive rendering", () => {
  const claims = Array.from({ length: 60 }, (_, i) =>
    i === 40 ? claim(i, { score: -0.8 }) : i === 55 ? claim(i, { disagreement: 0.5 }) : claim(i),
  );

  it("distinguishes a neutral finding from opposing findings at the same score", () => {
    renderBlock([
      claim(1, { score: 0, finding_count: 1, supporting_count: 0, neutral_count: 1 }),
      claim(2, { score: 0, finding_count: 2, contradicting_count: 1, disagreement: 1 }),
    ]);
    expect(screen.getByText(/Neutral evidence does not establish/)).toBeInTheDocument();
    expect(screen.getByText(/Some findings support this claim and others contradict it/)).toBeInTheDocument();
    expect(screen.getAllByText(/\{\{neutral\}\} neutral/)).toHaveLength(2);
    expect(screen.getByText(/At 0, findings may be neutral or cancel each other out/)).toBeInTheDocument();
  });

  it("always shows contradicting and disputed claims, then the first 25 others", () => {
    renderBlock(claims);
    expect(screen.getByText(/drug 40/)).toBeInTheDocument();
    expect(screen.getByText(/drug 55/)).toBeInTheDocument();
    expect(claimCards()).toHaveLength(2 + 25);
    expect(screen.queryByText(/drug 30 /)).not.toBeInTheDocument();
    expect(screen.getByText(/lean towards contradiction or are disputed/)).toBeInTheDocument();
    expect(screen.getByText("Contradicting or disputed claims")).toBeInTheDocument();
  });

  it("reveals more claims on demand", () => {
    renderBlock(claims);
    fireEvent.click(showMore()!);
    expect(claimCards()).toHaveLength(2 + 50);
    fireEvent.click(showMore()!);
    expect(claimCards()).toHaveLength(60);
    expect(showMore()).not.toBeInTheDocument();
  });

  it("shows the first 10 source relations per kind with a count", () => {
    renderBlock([claim(1)], Array.from({ length: 14 }, (_, i) => relation(i)));
    expect(screen.getByText("(14)")).toBeInTheDocument();
    expect(showMore()).toBeInTheDocument();
    fireEvent.click(showMore()!);
    expect(showMore()).not.toBeInTheDocument();
  });
});
