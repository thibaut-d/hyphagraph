import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import i18n from "../../i18n";
import { EvidenceTableSection } from "../../components/evidence/EvidenceTableSection";
import { DirectionBadge } from "../../components/ui";
import type { RelationRead } from "../../types/relation";
import { entityName } from "../claimPresentation";
import {
  formatDirectionLabel,
  formatRelationContext,
  formatRelationKind,
  formatRelationStatement,
  formatScopeFilterLabel,
} from "../relationPresentation";

vi.unmock("react-i18next");

const role = (role_type: string, slug: string, fr: string) => ({
  id: `${role_type}-${slug}`, relation_revision_id: "v1", entity_id: slug, role_type, entity_slug: slug,
  display_names: { fr, en: slug },
});
const relation = {
  id: "r1", source_id: "s1", kind: "causes", direction: "neutral", confidence: 0.6,
  created_at: "2027-01-01", updated_at: "2027-01-01",
  roles: [
    role("agent", "tramadol", "Tramadol"),
    role("target", "drowsiness", "Somnolence"),
    role("control_group", "placebo", "Placebo"),
  ],
} as unknown as RelationRead;

describe("labels on the French pages", () => {
  beforeEach(async () => { await i18n.changeLanguage("fr"); });
  afterAll(async () => { await i18n.changeLanguage("en"); });

  it("names the kind, the roles and the entities in the evidence table", () => {
    const { container } = render(
      <MemoryRouter>
        <EvidenceTableSection resolveNotes={() => null} language="fr" relations={[relation]} sortField="kind" sortOrder="asc" onSort={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.getByText("Cause")).toBeInTheDocument();
    expect(screen.getByText("Somnolence")).toHaveAttribute("href", "/entities/drowsiness");
    expect(screen.getByText(/Sujet abordé/)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/causes|Agent|Target|drowsiness/);
  });

  it("writes every recorded direction in French", () => {
    expect(["supports", "contradicts", "neutral", "mixed", "uncertain", "positive", null].map((d) => formatDirectionLabel(d, i18n.t)))
      .toEqual(["Soutient", "Contredit", "Neutre", "Résultats mixtes", "Incertain", "Soutient", "Neutre"]);
    render(<DirectionBadge direction="uncertain" />);
    expect(screen.getByText("Incertain")).toBeInTheDocument();
  });

  it("writes the statement in French and leaves the comparator to the context", () => {
    expect(formatRelationStatement(relation, i18n.t, "fr")).toBe("Tramadol · lien causal étudié avec : Somnolence");
    expect(formatScopeFilterLabel("dosage", "300 mg", i18n.t)).toBe("Dose: 300 mg");
    expect(formatScopeFilterLabel("subgroup.agent.dosage", "300 mg", i18n.t)).toBe("Dose: 300 mg");
    expect(formatScopeFilterLabel("outcome_measure", "NRS", i18n.t)).toBe("Critère évalué: NRS");
  });

  it("lists the comparator and the population that the statement leaves out", () => {
    const studied = { ...relation, roles: [...relation.roles, role("population", "adults", "Adultes")], scope: null, notes: null };
    expect(formatRelationContext(studied as RelationRead, i18n.t, "fr"))
      .toEqual(["Groupe témoin: Placebo", "Population: Adultes"]);
  });

  it("keeps an unknown kind readable instead of hiding it", () => {
    expect(formatRelationKind("causes_side_effect", i18n.t)).toBe("causes_side_effect");
  });

  it("names the entity in the title from its reading, else from its slug", () => {
    const entity = { id: "drowsiness", slug: "drowsiness" };
    expect(entityName(entity, { drowsiness: { fr: "Somnolence" } }, "fr")).toBe("Somnolence");
    expect(entityName({ id: "x", slug: "low-back-pain-x" }, undefined, "fr")).toBe("low back pain x");
  });
});
