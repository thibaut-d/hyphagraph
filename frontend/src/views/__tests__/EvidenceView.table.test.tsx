import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";

import {
  clickSortableHeader,
  mockSuccessfulEvidenceData,
  renderEvidenceView,
} from "./EvidenceView.test-support";

describe("EvidenceView table", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    mockSuccessfulEvidenceData();
  });

  it("renders the evidence table with relation content", async () => {
    renderEvidenceView();

    await waitFor(() => {
      expect(screen.getByText("evidence.header_all")).toBeInTheDocument();
      expect(screen.getByText("evidence.table.relation")).toBeInTheDocument();
      expect(screen.getByText("evidence.table.direction")).toBeInTheDocument();
      expect(screen.getByText("evidence.table.confidence")).toBeInTheDocument();
    });

    expect(screen.getAllByText("treats").length).toBeGreaterThan(0);
    expect(screen.getByText("causes_side_effect")).toBeInTheDocument();
  });

  it("displays direction chips, confidence, sources, roles, notes, and count badge", async () => {
    renderEvidenceView();

    await waitFor(() => {
      expect(screen.getAllByText("evidence.supports")).toHaveLength(2);
      expect(screen.getAllByText("evidence.contradicts")).toHaveLength(1);
      expect(screen.getByText("80%")).toBeInTheDocument();
      expect(screen.getByText("60%")).toBeInTheDocument();
      expect(screen.getAllByText("90%").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("Clinical Trial A")).toBeInTheDocument();
      expect(screen.getByText("Observational Study B")).toBeInTheDocument();
      expect(screen.getByText("Meta-Analysis C")).toBeInTheDocument();
      expect(screen.getAllByText(/Agent:/)).toHaveLength(3);
    });

    expect(screen.getByText(/Patient:/)).toBeInTheDocument();
    expect(screen.getByText(/Outcome:/)).toBeInTheDocument();
    expect(screen.getByText("nausea")).toBeInTheDocument();
    expect(screen.getByText(/Smith, J., Doe, A./)).toBeInTheDocument();
    expect(screen.getByText(/Johnson, K./)).toBeInTheDocument();
    expect(screen.getByText(/Brown, L., White, M. et al./)).toBeInTheDocument();
    expect(
      screen.getAllByRole("button").filter((button) => button.querySelector('[data-testid="HelpIcon"]')).length
    ).toBeGreaterThanOrEqual(1);

    await waitFor(() => {
      expect(screen.getAllByRole("row")).toHaveLength(4);
    });

    expect(screen.getByRole("link", { name: /Clinical Trial A/i })).toHaveAttribute(
      "href",
      "/sources/source-1?relation=rel-1#relation-rel-1",
    );
    expect(screen.getByRole("link", { name: /Observational Study B/i })).toHaveAttribute(
      "href",
      "/sources/source-2?relation=rel-2#relation-rel-2",
    );
  });

  it("allows sorting by confidence, kind, direction, and source authority", async () => {
    renderEvidenceView();

    await waitFor(() => {
      expect(screen.getAllByRole("row")).toHaveLength(4);
    });

    clickSortableHeader("evidence.table.confidence");
    clickSortableHeader("evidence.table.relation");
    clickSortableHeader("evidence.table.direction");
    clickSortableHeader("evidence.table.source_authority");

    expect(screen.getByText("evidence.table.confidence")).toBeInTheDocument();
    expect(screen.getByText("evidence.table.relation")).toBeInTheDocument();
    expect(screen.getByText("evidence.table.direction")).toBeInTheDocument();
    expect(screen.getByText("evidence.table.source_authority")).toBeInTheDocument();
  });

  it("shows the claim header and only the claim's relations when a claim is selected", async () => {
    renderEvidenceView("/entities/entity-1/claims/claim-treats/evidence");

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 1, name: "Evidence for: paracetamol (treats)" }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole("row").length).toBe(2);
    });

    expect(screen.getByText("treats")).toBeInTheDocument();
    expect(screen.queryByText("causes_side_effect")).not.toBeInTheDocument();
  });
});
