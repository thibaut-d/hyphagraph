import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";

import {
  getSource,
  listRelationsBySource,
  mockRelations,
  mockNavigate,
  mockSource,
  session,
  renderSourceDetailViewAt,
  renderSourceDetailView,
} from "./SourceDetailView.test-support";

describe("SourceDetailView rendering", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.signedIn = true;
  });

  describe("Source display", () => {
    beforeEach(() => {
      getSource.mockResolvedValue(mockSource);
      listRelationsBySource.mockResolvedValue(mockRelations);
    });

    it("keeps the document readable without curation controls for guests", async () => {
      session.signedIn = false;
      renderSourceDetailView(mockSource.id);
      expect(await screen.findByRole("heading", { name: mockSource.title! })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
      expect(screen.queryByTitle("Delete")).not.toBeInTheDocument();
      expect(screen.queryByText("publicationDraft.start")).toBeNull();
      expect(screen.queryByRole("link", { name: "Jump to extraction" })).not.toBeInTheDocument();
    });

    it("opens a private preparation for the displayed source without generating yet", async () => {
      renderSourceDetailView(mockSource.id);
      fireEvent.click(await screen.findByText("publicationDraft.start"));
      expect(mockNavigate).toHaveBeenCalledWith("/?prepare=&publication=" + mockSource.id);
    });

    it("warns about a retraction before the findings and links to the notice", async () => {
      getSource.mockResolvedValue({ ...mockSource, publication_notice: { status: "retracted", pmid: "41317699" } });
      renderSourceDetailView(mockSource.id);
      const note = await screen.findByRole("note");
      expect(note).toHaveTextContent("publication_notice.retracted_detail");
      expect(screen.getByRole("link", { name: "publication_notice.read" }))
        .toHaveAttribute("href", "https://pubmed.ncbi.nlm.nih.gov/41317699/");
    });

    it("says nothing when the study carries no notice", async () => {
      renderSourceDetailView(mockSource.id);
      await screen.findByRole("heading", { name: mockSource.title! });
      expect(screen.queryByRole("note")).not.toBeInTheDocument();
    });

    it("opens a report about this study from an assistant's link", async () => {
      const open = vi.fn();
      renderSourceDetailViewAt(`/sources/${mockSource.id}?report=ai`, open);
      await waitFor(() => expect(open).toHaveBeenCalledOnce());
      expect(open).toHaveBeenCalledWith(
        { type: "study", id: mockSource.id, title: mockSource.title }, "ai_assisted",
      );
      expect(window.location.search).toBe("");
    });

    it("displays source title", async () => {
      renderSourceDetailView(mockSource.id);

      await waitFor(() => {
        // Title appears in both the breadcrumb and the h4 heading; use heading role for specificity
        expect(screen.getByRole("heading", { name: "Test Study on Aspirin" })).toBeInTheDocument();
      });
    });

    it("displays source kind", async () => {
      renderSourceDetailView(mockSource.id);

      await waitFor(() => {
        expect(screen.getAllByText(/study/i).length).toBeGreaterThan(0);
      });
    });

    it("displays source year", async () => {
      renderSourceDetailView(mockSource.id);

      await waitFor(() => {
        expect(screen.getByText("2020")).toBeInTheDocument();
      });
    });

    it("displays trust level percentage", async () => {
      renderSourceDetailView(mockSource.id);

      await waitFor(() => {
        expect(screen.getByText("Evidence weight: 85%")).toBeInTheDocument();
        expect(screen.queryByText("Quality: 85%")).not.toBeInTheDocument();
      });
    });

    it("shows source action buttons", async () => {
      renderSourceDetailView(mockSource.id);

      await waitFor(() => {
        expect(screen.getAllByTitle(/edit/i).length).toBeGreaterThan(0);
        expect(screen.getAllByTitle(/delete/i).length).toBeGreaterThan(0);
      });
    });

    it("shows the verification summary and document summary before extraction controls", async () => {
      renderSourceDetailView(mockSource.id);

      await waitFor(() => {
        expect(screen.getByText("Recorded in the graph")).toBeInTheDocument();
        expect(screen.getByText("Document summary")).toBeInTheDocument();
        expect(
          screen.getByText("This study reports that aspirin reduced platelet aggregation in the observed cohort."),
        ).toBeInTheDocument();
      });

      const verificationSummary = screen.getByText("Recorded in the graph");
      const evidenceSection = screen.getByRole("heading", { name: "Publication and extractions" });
      const extractionSection = screen.getByRole("heading", { name: "Knowledge Extraction" });

      expect(
        verificationSummary.compareDocumentPosition(evidenceSection) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        evidenceSection.compareDocumentPosition(extractionSection) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });

  describe("Relations display", () => {
    beforeEach(() => {
      getSource.mockResolvedValue(mockSource);
      listRelationsBySource.mockResolvedValue(mockRelations);
    });

    it("displays the relations section and relation rows", async () => {
      renderSourceDetailView(mockSource.id);

      await waitFor(() => {
        expect(screen.getByRole("heading", { name: "Linked relations and entities" })).toBeInTheDocument();
        expect(screen.getAllByText("effect").length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText("mechanism").length).toBeGreaterThanOrEqual(1);
        // Both findings, one of them recorded with the older "positive", and the filter.
        expect(screen.getAllByText("Supports")).toHaveLength(3);
        expect(screen.queryByText("supports")).not.toBeInTheDocument();
      });
    });

    it("does not turn a note into a source quotation or an extracted assertion", async () => {
      renderSourceDetailView(mockSource.id);
      expect(await screen.findByText("2 linked relations, 0 with an extracted assertion.")).toBeInTheDocument();
      expect(screen.queryByText("Extracted assertions")).not.toBeInTheDocument();
      expect(screen.queryByText('"Aspirin inhibits cyclooxygenase in platelets."')).not.toBeInTheDocument();
    });

    it("counts only recorded assertions on the right source and links each to its relation", async () => {
      listRelationsBySource.mockResolvedValue([
        { ...mockRelations[0], evidence_context: { assertion_text: "  " } },
        { ...mockRelations[1], evidence_context: { assertion_text: "Result A" } },
        { ...mockRelations[0], source_id: "another-source", evidence_context: { assertion_text: "Result B" } },
      ]);
      renderSourceDetailView(mockSource.id);
      expect(await screen.findByText("2 linked relations, 1 with an extracted assertion.")).toBeInTheDocument();
      expect(screen.getByText("Result A")).toBeInTheDocument();
      expect(screen.queryByText("Result B")).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Open relation evidence" })).toHaveAttribute(
        "href",
        "/relations/rel-2",
      );
    });

    it("shows entity links and per-relation action buttons", async () => {
      renderSourceDetailView(mockSource.id);

      await waitFor(() => {
        // Two per-relation icon buttons, plus labelled buttons in the page header
        expect(screen.getAllByTitle(/edit/i).length).toBeGreaterThanOrEqual(2);
        expect(screen.getAllByTitle(/delete/i).length).toBeGreaterThanOrEqual(2);
        expect(screen.getByText("Edit", { selector: "a" })).toHaveAttribute("href", `/sources/${mockSource.id}/edit`);
        expect(screen.getByText("Delete", { selector: "button" })).toBeInTheDocument();
      });

      const effectGroup = await screen.findByRole("button", { name: /effect 1 1 supports/i });
      if (effectGroup.getAttribute("aria-expanded") === "false") {
        fireEvent.click(effectGroup);
      }

      const mechanismGroup = await screen.findByRole("button", { name: /mechanism 1 1 supports/i });
      if (mechanismGroup.getAttribute("aria-expanded") === "false") {
        fireEvent.click(mechanismGroup);
      }

      expect(await screen.findByRole("link", { name: "Aspirin" })).toHaveAttribute(
        "href",
        "/entities/aspirin",
      );
      expect(screen.getByRole("link", { name: "Platelets" })).toHaveAttribute(
        "href",
        "/entities/platelets",
      );
      expect(screen.getAllByText("Drug")).toHaveLength(2);
    });

    it("highlights and anchors the requested relation from evidence navigation", async () => {
      const positions: string[] = [];
      window.HTMLElement.prototype.scrollIntoView = vi.fn(function (this: HTMLElement) {
        const group = this.closest(".MuiAccordion-root");
        positions.push(group?.querySelector("[aria-expanded]")?.getAttribute("aria-expanded") ?? "missing");
      });

      renderSourceDetailViewAt(`/sources/${mockSource.id}?relation=rel-2#relation-rel-2`);

      await waitFor(() => {
        expect(document.getElementById("relation-rel-2")).toHaveAttribute("data-highlighted", "true");
      });

      const highlightedRow = document.getElementById("relation-rel-2");
      expect(highlightedRow).toHaveAttribute("data-highlighted", "true");
      expect(screen.getByText("Your selection")).toBeInTheDocument();
      expect(screen.getByText("Aspirin inhibits cyclooxygenase in platelets.")).toBeInTheDocument();

      await waitFor(() => {
        expect(window.HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith({
          behavior: "instant",
          block: "center",
        });
      });
      expect(positions).toEqual(["true"]);
    });
  });

  describe("Empty relations", () => {
    beforeEach(() => {
      getSource.mockResolvedValue(mockSource);
      listRelationsBySource.mockResolvedValue([]);
    });

    it("displays no relations message when empty", async () => {
      renderSourceDetailView(mockSource.id);

      await waitFor(() => {
        expect(screen.getByText(/no relations/i)).toBeInTheDocument();
      });
    });
  });

});
