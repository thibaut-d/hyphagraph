import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { counterparts, evidenceSummary, harmVerdictOf, OutcomeDomainSection, verdictOf } from "../OutcomeDomainSection";
import * as api from "../../../api/inferences";
import type { DomainClaim, DomainReadingRead } from "../../../types/inference";

vi.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init: () => undefined },
  useTranslation: () => ({
    t: (k: string, o?: Record<string, unknown>) => (o && "count" in o ? `${k}:${o.count}` : k),
    i18n: { language: "fr" },
  }),
}));

const FM = { role_type: "condition", entity_id: "fm", entity_slug: "fibromyalgia", display_names: { fr: "Fibromyalgie" } };
const PLACEBO = { role_type: "control_group", entity_id: "pl", entity_slug: "placebo", display_names: {} };

function claim(key: string, agent: string, sources: number, extra: Partial<DomainClaim> = {}): DomainClaim {
  return {
    claim_id: `${key}-${agent}`, domain_key: key, domain_labels: { en: key, fr: `FR ${key}` }, kind: "treats",
    participants: [{ role_type: "agent", entity_id: agent, entity_slug: agent, display_names: {} }, FM],
    comparators: [PLACEBO], comparator_category: "placebo", score: 0.8, coverage: sources, confidence: 0.5,
    disagreement: 0, finding_count: sources, source_count: sources, supporting_studies: sources,
    contradicting_studies: 0, neutral_studies: 0, mixed_studies: 0, relation_ids: [],
    counted_studies: sources, lead_source_id: null, lead_design: null, lead_year: null,
    set_aside_agreeing: 0, set_aside_disagreeing: 0,
    breakdown: [{ component: "aspect", entity_id: "sq", entity_slug: "sleep-quality", qualifiers: [], score: 1,
      finding_count: 1, source_count: 1, supporting_count: 1, contradicting_count: 0, neutral_count: 0 }],
    ...extra,
  };
}

describe("verdictOf", () => {
  it("uses the ±0.3 thresholds and distinguishes neutral findings from conflicting results", () => {
    expect(verdictOf(0.5, false)).toBe("beneficial");
    expect(verdictOf(-0.4, false)).toBe("unfavourable");
    expect(verdictOf(0, true)).toBe("inconclusive");
    expect(verdictOf(0.1, false)).toBe("uncertain");
    expect(verdictOf(null, false)).toBe("none");
  });
});

describe("counterparts", () => {
  it("names the treatment on a condition page and the condition on a treatment page", () => {
    const participants = claim("pain", "pregabalin", 1).participants;
    expect(counterparts(participants, "fm").map((p) => p.entity_id)).toEqual(["pregabalin"]);
    expect(counterparts(participants, "pregabalin").map((p) => p.entity_id)).toEqual(["fm"]);
  });
});

describe("harmVerdictOf", () => {
  it("reads a positive score as more harm and a negative one as unconfirmed excess", () => {
    expect(harmVerdictOf(0.6, false)).toBe("harm_more");
    expect(harmVerdictOf(-1, false)).toBe("harm_excess_unconfirmed");
    expect(harmVerdictOf(0, false)).toBe("uncertain");
    expect(harmVerdictOf(null, true)).toBe("none");
    expect(harmVerdictOf(0, true)).toBe("harm_inconclusive");
    expect(harmVerdictOf(0.1, false)).toBe("uncertain");
  });
});

describe("evidenceSummary", () => {
  const t = ((k: string, o?: Record<string, unknown>) =>
    (o && "count" in o ? `${k}:${o.count}` : o && "year" in o ? `${k}(${o.year})` : k)) as never;
  it("counts studies when there is no evidence synthesis", () => {
    expect(evidenceSummary(claim("pain", "a", 3), t)).toBe("domain.studies:3");
  });
  it("names the pooled reviews, later studies and earlier ones covered by the reviews", () => {
    const c = claim("pain", "a", 9, { counted_studies: 2, lead_source_id: "s", lead_design: "meta_analysis",
      lead_year: 2013, review_count: 4, reviews_agreeing: 4, reviews_disagreeing: 0,
      set_aside_agreeing: 2, set_aside_disagreeing: 1 });
    expect(evidenceSummary(c, t)).toBe(
      "domain.reviews_pooled:4 · domain.later_studies:1 · domain.earlier_studies:3");
  });
});

describe("OutcomeDomainSection", () => {
  it("does not claim safety from one neutral review of adverse events", async () => {
    vi.spyOn(api, "getDomainReadingForEntity").mockResolvedValue({
      domains: [claim("adverse_events", "thc-dominant-medicines", 1, {
        score: 0, neutral_studies: 1, supporting_studies: 0,
      })],
      composites: [],
    });
    render(<MemoryRouter><OutcomeDomainSection entityId="fm" /></MemoryRouter>);
    expect(await screen.findByText("domain.verdict.harm_inconclusive")).toBeInTheDocument();
  });

  it("groups by domain in grid order, lists treatments with studies, shows the breakdown", async () => {
    const reading: DomainReadingRead = {
      domains: [claim("sleep", "pregabalin", 3), claim("pain", "duloxetine", 2), claim("pain", "pregabalin", 6)],
      composites: [{ claim: { ...claim("x", "pregabalin", 2), participants: [
        { role_type: "agent", entity_id: "pregabalin", entity_slug: "pregabalin", display_names: {} }, FM,
        { role_type: "target", entity_id: "fiq", entity_slug: "fiq", display_names: {} }],
        qualifiers: [], supporting_count: 2, contradicting_count: 0, neutral_count: 0, context_count: 0 } as never,
        covers: ["pain", "sleep"] }],
    };
    vi.spyOn(api, "getDomainReadingForEntity").mockResolvedValue(reading);
    render(<MemoryRouter><OutcomeDomainSection entityId="fm" /></MemoryRouter>);

    const groups = await screen.findAllByTestId("domain-group");
    expect(groups.map((g) => g.querySelector("h6")?.textContent)).toEqual(["FR pain", "FR sleep"]);
    const painRows = groups[0].querySelectorAll("[data-testid=domain-row]");
    expect(painRows[0].textContent).toContain("pregabalin");  // most studies first
    expect(painRows[0].textContent).toContain("domain.studies:6");
    expect(screen.getAllByText("pregabalin")[0].closest("a")).toHaveAttribute("href", "/entities/pregabalin");
    fireEvent.click(screen.getAllByText("domain.show_detail")[0]);
    expect(await within(painRows[0] as HTMLElement).findByText(/sleep quality/)).toBeInTheDocument();
    expect(screen.getByTestId("domain-composites").textContent).toContain("fiq");
  });

  it("renders nothing when no finding is linked to a domain", async () => {
    const spy = vi.spyOn(api, "getDomainReadingForEntity").mockResolvedValue({ domains: [], composites: [] });
    const { container } = render(<MemoryRouter><OutcomeDomainSection entityId="fm" /></MemoryRouter>);
    await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
