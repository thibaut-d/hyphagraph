import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import i18n from "../../i18n";
import type { SourceContribution } from "../../api/explanations";
import type { RelationRead } from "../../types/relation";
import { EvidenceTrace } from "../EvidenceTrace";
import { SourceRelationsSection } from "../source-detail/SourceRelationsSection";

vi.unmock("react-i18next");

const notes = { en: "59/107 vs 28/93; P = 0.12.", fr: "Résultat non concluant." };
const contribution: SourceContribution = {
  source_id: "source-1",
  source_title: "Antipsychotics for fibromyalgia",
  source_authors: [],
  source_year: 2016,
  source_kind: "review",
  source_trust: 0.9,
  source_url: "https://example.com/1",
  relation_id: "rel-1",
  relation_kind: "causes",
  relation_direction: "neutral",
  relation_confidence: 0.45,
  relation_scope: null,
  relation_notes: notes,
  statement_kind: "finding",
  evidence_weight: 0.4,
  contribution_percentage: 100,
};
const relation: RelationRead = {
  id: "rel-1",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-02T00:00:00Z",
  source_id: "source-1",
  kind: "causes",
  direction: "neutral",
  confidence: 0.45,
  scope: null,
  notes,
  created_with_llm: null,
  status: "confirmed",
  llm_review_status: null,
  roles: [],
};
const showResult = (relation_notes = notes as Record<string, string>) =>
  render(<MemoryRouter><EvidenceTrace sourceChain={[{ ...contribution, relation_notes }]} /></MemoryRouter>);
const showSource = () =>
  render(
    <MemoryRouter>
      <SourceRelationsSection relations={[relation]} relationsError={null} highlightedRelationId="rel-1" />
    </MemoryRouter>,
  );

describe("language of a recorded note", () => {
  beforeEach(async () => { await i18n.changeLanguage("fr"); });
  afterAll(async () => { await i18n.changeLanguage("en"); });

  it.each([["result page", showResult], ["source page", showSource]])(
    "shows the French note, then the original with its figures, on the %s",
    (_page, show) => {
      show();
      const french = screen.getByText(/Résultat non concluant/);
      const original = screen.getByText(notes.en);
      expect(french.compareDocumentPosition(original) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(original).toHaveAttribute("lang", "en");
      expect(screen.getByText(/Note d’origine en anglais/)).toBeInTheDocument();
    },
  );

  it("shows an English-only note once, without the label", () => {
    showResult({ en: "Only recorded in English." });
    expect(screen.getByText(/Only recorded in English/)).toBeInTheDocument();
    expect(screen.queryByText(/Note d’origine/)).not.toBeInTheDocument();
  });

  it("keeps the English page unchanged", async () => {
    await i18n.changeLanguage("en");
    showResult();
    expect(screen.getByText(/59\/107 vs 28\/93/)).toBeInTheDocument();
    expect(screen.queryByText(/Résultat non concluant/)).not.toBeInTheDocument();
  });
});
