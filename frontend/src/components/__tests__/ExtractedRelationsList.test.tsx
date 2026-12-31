import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../i18n";
import { getRelationKey } from "../../utils/extractionRelation";
import { ALL_RELATION_TYPES } from "../../types/extraction";

import { ExtractedRelationsList } from "../ExtractedRelationsList";
import type { ExtractedEntity, ExtractedRelation } from "../../types/extraction";

vi.unmock("react-i18next");

const naryRelation: ExtractedRelation = {
  relation_type: "treats",
  roles: [
    { entity_slug: "duloxetine", role_type: "agent" },
    { entity_slug: "juvenile-fibromyalgia", role_type: "target" },
    { entity_slug: "adolescents", role_type: "population" },
    { entity_slug: "pain-intensity", role_type: "outcome" },
    { entity_slug: "placebo", role_type: "control_group" },
  ],
  confidence: "high",
  text_span:
    "Duloxetine demonstrated modest improvements in pain among adolescents with juvenile fibromyalgia compared with placebo.",
  notes: "Reported as a modest improvement with adverse effects.",
  scope: {
    duration: "12 weeks",
  },
  evidence_context: {
    statement_kind: "finding",
    finding_polarity: "supports",
    evidence_strength: "strong",
    study_design: "randomized_controlled_trial",
    sample_size: 120,
    sample_size_text: "n=120",
    assertion_text: "Duloxetine improved pain compared with placebo in adolescents with juvenile fibromyalgia.",
    methodology_text: "Randomized placebo-controlled comparison.",
    statistical_support: "p=0.01",
  },
};

const extractedEntities: ExtractedEntity[] = [
  {
    slug: "duloxetine",
    summary: "Drug mention",
    category: "drug",
    confidence: "high",
    text_span: "duloxetine",
  },
  {
    slug: "juvenile-fibromyalgia",
    summary: "Condition mention",
    category: "disease",
    confidence: "high",
    text_span: "Fibromyalgia is a chronic widespread pain condition",
  },
  {
    slug: "adolescents",
    summary: "Population mention",
    category: "population",
    confidence: "high",
    text_span: "adolescents",
  },
  {
    slug: "pain-intensity",
    summary: "Outcome mention",
    category: "outcome",
    confidence: "high",
    text_span: "pain intensity",
  },
  {
    slug: "placebo",
    summary: "Comparator mention",
    category: "other",
    confidence: "high",
    text_span: "placebo",
  },
];

describe("ExtractedRelationsList", () => {
  beforeEach(async () => { await i18n.changeLanguage("en"); });

  it("uses French labels without translating the evidence or changing selection keys", async () => {
    await i18n.changeLanguage("fr");
    const onToggle = vi.fn();
    const key = getRelationKey(naryRelation);
    render(<ExtractedRelationsList relations={[naryRelation]} selectedRelations={new Set([key])} onToggle={onToggle} />);
    for (const label of [
      "Effet thérapeutique étudié", "Résultat", "Soutient", "Niveau de preuve · fort",
      "Essai randomisé", "Durée · 12 weeks", "Groupe témoin", "Confiance élevée", "Énoncé principal",
      "Données et méthode", "Résultats statistiques", "p=0.01", `"${naryRelation.text_span}"`,
    ]) expect(screen.getByText(label)).toBeVisible();
    const checkbox = screen.getByRole("checkbox", { name: "Sélectionner la relation 1" });
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);
    expect(onToggle).toHaveBeenCalledWith(key);
  });

  it.each(["fr", "en"])("names every supported relation in %s", (lang) => {
    for (const kind of ALL_RELATION_TYPES) {
      expect(i18n.getResource(lang, "translation", "extraction_preview.relation.relationType." + kind)).toBeTruthy();
    }
  });

  it("renders n-ary relation roles directly instead of reducing the relation to subject and object", () => {
    render(
      <ExtractedRelationsList
        relations={[naryRelation]}
        entities={extractedEntities}
        selectedRelations={new Set(["selected"])}
        onToggle={vi.fn()}
      />,
    );

    expect(screen.getByText("Treats")).toBeInTheDocument();
    expect(screen.getByText("agent")).toBeInTheDocument();
    expect(screen.getByText("duloxetine")).toBeInTheDocument();
    expect(screen.getByText("target")).toBeInTheDocument();
    expect(screen.getByText("Juvenile fibromyalgia")).toBeInTheDocument();
    expect(screen.queryByText("Fibromyalgia is a chronic widespread pain condition")).not.toBeInTheDocument();
    expect(screen.getByText("population")).toBeInTheDocument();
    expect(screen.getByText("adolescents")).toBeInTheDocument();
    expect(screen.getByText("outcome")).toBeInTheDocument();
    expect(screen.getByText("pain intensity")).toBeInTheDocument();
    expect(screen.getByText("control group")).toBeInTheDocument();
    expect(screen.getByText("placebo")).toBeInTheDocument();
    expect(screen.getByText("Finding")).toBeInTheDocument();
    expect(screen.getByText("Supports")).toBeInTheDocument();
    expect(screen.getByText("Evidence: strong")).toBeInTheDocument();
    expect(screen.getByText("Randomized trial")).toBeInTheDocument();
    expect(screen.getByText("n=120")).toBeInTheDocument();
    expect(screen.getByText("Duration · 12 weeks")).toBeInTheDocument();
    expect(screen.getByText("Core statement")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Duloxetine improved pain compared with placebo in adolescents with juvenile fibromyalgia.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Evidence / methodology")).toBeInTheDocument();
    expect(screen.getByText("Randomized placebo-controlled comparison.")).toBeInTheDocument();
    expect(screen.getByText("Statistical support")).toBeInTheDocument();
    expect(screen.getByText("p=0.01")).toBeInTheDocument();
    expect(
      screen.getByText(
        '"Duloxetine demonstrated modest improvements in pain among adolescents with juvenile fibromyalgia compared with placebo."',
      ),
    ).toBeInTheDocument();
  });

  it("renders labels for observational relation types without falling back to Other", () => {
    render(
      <ExtractedRelationsList
        relations={[
          {
            ...naryRelation,
            relation_type: "associated_with",
            roles: [
              { entity_slug: "dysautonomia", role_type: "target" },
              { entity_slug: "fibromyalgia", role_type: "condition" },
            ],
            text_span: "Dysautonomia was associated with fibromyalgia.",
          },
        ]}
        selectedRelations={new Set(["selected"])}
        onToggle={vi.fn()}
      />,
    );

    expect(screen.getByText("Associated With")).toBeInTheDocument();
  });
});
