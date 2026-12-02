import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { InferenceSection } from "../InferenceSection";
import type { InferenceSectionProps } from "../InferenceSection";
import type { EntityRead } from "../../../types/entity";

vi.mock("../../InferenceBlock", () => ({
  InferenceBlock: () => <div data-testid="inference-block" />,
}));

const baseProps: Omit<InferenceSectionProps, "inferenceStatus"> = {
  entity: { id: "e1", slug: "fibromyalgia" } as EntityRead,
  inference: null,
  filteredInference: null,
  scopeFilter: {},
  evidenceFilterCount: 0,
  hiddenRelationsCount: 0,
  loadingSources: false,
  onOpenEvidenceFilter: vi.fn(),
  onClearScopeFilters: vi.fn(),
  scopeFilterPanel: null,
};

describe("InferenceSection", () => {
  it("shows a loading state, not 'No data', while the reading loads", () => {
    render(<InferenceSection {...baseProps} inferenceStatus="loading" />);
    expect(screen.getByRole("status", { name: "Loading the computed reading…" })).toBeInTheDocument();
    expect(screen.queryByText("No data")).not.toBeInTheDocument();
  });

  it("shows nothing in place of the reading when loading failed", () => {
    render(<InferenceSection {...baseProps} inferenceStatus="failed" />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByText("No data")).not.toBeInTheDocument();
  });

  it("says there is no data once loaded empty", () => {
    render(<InferenceSection {...baseProps} inferenceStatus="ready" />);
    expect(screen.getByText("No data")).toBeInTheDocument();
  });

  it("renders the reading once loaded", () => {
    const inference = { entity_id: "e1", relations_by_kind: {}, claim_inferences: [] };
    render(
      <InferenceSection
        {...baseProps}
        inference={inference as never}
        filteredInference={inference as never}
        inferenceStatus="ready"
      />,
    );
    expect(screen.getByTestId("inference-block")).toBeInTheDocument();
  });
});
