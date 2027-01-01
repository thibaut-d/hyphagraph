import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";

import {
  mockSuccessfulEvidenceData,
  renderEvidenceView,
} from "./EvidenceView.test-support";
import * as explanationsApi from "../../api/explanations";
import type { ExplanationRead } from "../../api/explanations";
import { ErrorCode, ParsedAppError } from "../../utils/errorHandler";

describe("EvidenceView navigation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    mockSuccessfulEvidenceData();
  });

  it("renders breadcrumbs and the back button", async () => {
    renderEvidenceView();

    await waitFor(() => {
      expect(screen.getByText("evidence.header_all")).toBeInTheDocument();
    });

    expect(screen.getByText("menu.entities")).toBeInTheDocument();
    // Entities no longer carry a label: the breadcrumb shows the slug.
    expect(screen.getAllByText("paracetamol").length).toBeGreaterThan(0);
    expect(screen.getByText("evidence.title")).toBeInTheDocument();
    expect(screen.getByText("common.back")).toBeInTheDocument();
  });

  it("displays the scientific audit note", async () => {
    renderEvidenceView();

    await waitFor(() => {
      expect(screen.getByText(/evidence.audit_note/)).toBeInTheDocument();
    });
  });

  it("moves an old evidence link to the current result", async () => {
    const explain = vi
      .spyOn(explanationsApi, "getExplanation")
      .mockResolvedValue({ claim: { claim_id: "claim-treats" } } as ExplanationRead);
    renderEvidenceView("/entities/paracetamol/claims/claim-before-merge/evidence");

    expect(await screen.findByText("Clinical Trial A")).toBeInTheDocument();
    expect(screen.queryByText("Meta-Analysis B")).not.toBeInTheDocument();
    expect(explain).toHaveBeenCalledExactlyOnceWith("entity-1", "claim-before-merge");
  });

  it("offers the record when the result no longer exists", async () => {
    vi.spyOn(explanationsApi, "getExplanation").mockRejectedValue(
      new ParsedAppError({
        userMessage: "Claim not found for this entity",
        developerMessage: "Claim not found for this entity",
        code: ErrorCode.NOT_FOUND,
      }),
    );
    renderEvidenceView("/entities/paracetamol/claims/gone/evidence");

    expect(await screen.findByRole("link", { name: "claim.not_found_action" })).toHaveAttribute(
      "href",
      "/entities/paracetamol",
    );
  });

  it("does not claim there is no evidence while looking for the current result", async () => {
    const explain = vi
      .spyOn(explanationsApi, "getExplanation")
      .mockReturnValue(new Promise<ExplanationRead>(() => {}));
    renderEvidenceView("/entities/paracetamol/claims/claim-before-merge/evidence");

    await waitFor(() => expect(explain).toHaveBeenCalled());
    expect(screen.getByText("evidence.loading")).toBeInTheDocument();
    expect(screen.queryByText("evidence.audit_note")).not.toBeInTheDocument();
  });

  it("shows the failure when the lookup fails", async () => {
    vi.spyOn(explanationsApi, "getExplanation").mockRejectedValue(
      new ParsedAppError({
        userMessage: "Server unavailable",
        developerMessage: "503",
        code: ErrorCode.INTERNAL_SERVER_ERROR,
      }),
    );
    renderEvidenceView("/entities/paracetamol/claims/claim-before-merge/evidence");

    // The page and the notification both say it, one just after the other.
    await waitFor(() => expect(screen.getAllByText("Server unavailable")).toHaveLength(2));
  });
});
