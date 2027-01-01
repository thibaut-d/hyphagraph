import { describe, expect, it } from "vitest";

import type { ClaimInference } from "../../types/inference";
import { formatClaimComparators, formatClaimStatement, participantName } from "../claimPresentation";

const t = (key: string, options?: Record<string, unknown>) => {
  let text = String(options?.defaultValue ?? key);
  Object.entries(options ?? {}).forEach(([k, v]) => {
    text = text.replace(`{{${k}}}`, String(v));
  });
  return text;
};

function claim(overrides: Partial<ClaimInference>): ClaimInference {
  return {
    claim_id: "c",
    kind: "treats",
    participants: [
      { role_type: "agent", entity_id: "1", entity_slug: "duloxetine" },
      { role_type: "target", entity_id: "2", entity_slug: "pain" },
      { role_type: "condition", entity_id: "3", entity_slug: "fibromyalgia" },
    ],
    comparators: [],
    comparator_category: "unspecified",
    score: 1,
    coverage: 1,
    confidence: 0.6,
    disagreement: 0,
    finding_count: 1,
    context_count: 0,
    source_count: 1,
    supporting_count: 1,
    contradicting_count: 0,
    neutral_count: 0,
    relation_ids: [],
    ...overrides,
  };
}

describe("claim presentation", () => {
  it("reads as intervention, verb, outcome and disease context", () => {
    expect(formatClaimStatement(claim({}), t)).toBe("duloxetine treats pain — in fibromyalgia");
  });

  it("names the comparators when there are some", () => {
    const withPlacebo = claim({
      comparator_category: "placebo",
      comparators: [{ role_type: "control_group", entity_id: "4", entity_slug: "placebo" }],
    });
    expect(formatClaimComparators(withPlacebo, t)).toBe("vs placebo");
  });

  it("uses the comparator written in the article when no entity was linked", () => {
    expect(
      formatClaimComparators(claim({ comparator_category: "active", comparator_texts: ["usual care"] }), t),
    ).toBe("vs usual care");
  });

  it("says one group only when every finding is a change inside one group", () => {
    const label = (over: Partial<ClaimInference>) => formatClaimComparators(claim(over), t);
    expect(label({ finding_count: 2, within_group_count: 2 })).toBe("result within one group");
    expect(label({ finding_count: 2, within_group_count: 1 })).toBe("comparator not stated");
    expect(label({ finding_count: 0, within_group_count: 0 })).toBe("comparator not stated");
    expect(label({ finding_count: 1, within_group_count: 1, comparator_category: "active", comparator_texts: ["usual care"] }))
      .toBe("vs usual care");
  });

  it("says when the comparator is not stated", () => {
    expect(formatClaimComparators(claim({}), t)).toBe("comparator not stated");
  });
});

describe("statements recorded without an agent", () => {
  const says = (kind: string, ...roles: [string, string][]) => formatClaimStatement({
    kind, qualifiers: [],
    participants: roles.map(([role_type, entity_slug]) => ({ role_type, entity_id: entity_slug, entity_slug })),
  }, t);

  it.each([
    ["associated_with", [["condition", "fibromyalgia"], ["target", "depression"]], "fibromyalgia associated with depression"],
    ["associated_with", [["target", "adverse-events"], ["population", "female-sex"]], "female sex associated with adverse events"],
    ["associated_with", [["biomarker", "crp"], ["condition", "fibromyalgia"]], "crp associated with fibromyalgia"],
    ["increases_risk", [["target", "stroke"], ["condition", "endometriosis"]], "endometriosis increases risk stroke"],
    ["prevalence_in", [["condition", "chronic-pain"], ["target", "weak-opioids"]], "weak opioids prevalence in chronic pain"],
    ["prevalence_in", [["condition", "ibs"], ["target", "nausea"], ["study_group", "placebo"]], "nausea prevalence in placebo — in ibs"],
    ["affects_population", [["population", "women"], ["condition", "fibromyalgia"]], "fibromyalgia affects population women"],
    ["mechanism", [["condition", "fibromyalgia"], ["mechanism", "sensitization"]], "sensitization mechanism fibromyalgia"],
    ["associated_with", [["target", "depression"]], "depression (associated with)"],
  ] as [string, [string, string][], string][])("%s %j", (kind, roles, expected) => {
    expect(says(kind, ...roles)).toBe(expected);
  });

  it("keeps the measure apart from what is studied", () => {
    expect(says("associated_with", ["condition", "fibromyalgia"], ["outcome", "genetic-correlation"], ["target", "cannabis-use-disorder"]))
      .toBe("fibromyalgia associated with cannabis use disorder — genetic correlation");
  });
});

describe("participantName", () => {
  const p = { role_type: "agent", entity_id: "id", entity_slug: "ssris", display_names: { en: "SSRIs", fr: "ISRS" } };

  it("uses the interface language, then English, then the concept caption", () => {
    expect(participantName(p, "fr-FR")).toBe("ISRS");
    expect(participantName(p, "de")).toBe("SSRIs");
    expect(participantName({ ...p, display_names: {} }, "fr")).toBe("ssris");
  });
  it.each([
    ["preeclampsia", "Prééclampsie", "Pre-eclampsia"],
    ["ovarian-cancer", "Cancer de l’ovaire", "Ovarian cancer"],
    ["bimekizumab", "Bimékizumab", "Bimekizumab"],
    ["pain-response", "Réponse de la douleur au traitement", "Pain response"],
    ["traditional-chinese-herbal-medicine", "Phytothérapie traditionnelle chinoise", "Traditional Chinese herbal medicine"],
    ["adenomyosis", "Adénomyose", "Adenomyosis"],
    ["pain-freedom-at-2-hours", "Absence de douleur à deux heures", "Pain freedom at two hours"],
    ["item-5-ht3-receptor-antagonists", "Antagonistes des récepteurs 5-HT3", "5-HT3 receptor antagonists"],
    ["male-sex", "Sexe masculin", "Male sex"],
    ["core-training", "Entraînement du tronc", "Core training"],
    ["core-muscle-training", "Renforcement des muscles du tronc", "Core muscle training"],
  ])("labels %s independently of the question population and study findings", (slug, fr, en) => {
    const item = { ...p, entity_slug: slug, display_names: {} };
    expect(participantName(item, "fr-FR")).toBe(fr);
    expect(participantName(item, "en-GB")).toBe(en);
    expect(participantName({ ...item, display_names: p.display_names }, "fr")).toBe("ISRS");
    expect(participantName({ ...item, display_names: { en: "Preferred" } }, "fr")).toBe("Preferred");
    expect(item.entity_slug).toBe(slug);
  });
  it("makes unknown slugs readable and leaves identifiers intact", () => {
    expect(participantName({ ...p, display_names: {}, entity_slug: "other-topic_name" }, "fr")).toBe("other topic name");
    expect(participantName({ ...p, display_names: {}, entity_slug: null })).toBe("id");
  });
});

describe("subgroup qualifiers", () => {
  it("names the subgroup next to the participant it narrows", () => {
    const statement = formatClaimStatement(
      claim({ qualifiers: [{ role_type: "target", key: "location", value: "abdominal" }] }),
      t,
    );
    expect(statement).toBe("duloxetine treats pain (location: abdominal) — in fibromyalgia");
  });

  it("leaves statements without qualifiers unchanged", () => {
    expect(formatClaimStatement(claim({}), t)).toBe("duloxetine treats pain — in fibromyalgia");
  });
});

describe("roll-up breakdown parts", () => {
  const base = {
    entity_id: "2", entity_slug: "chronic-pain", qualifiers: [], score: 1, finding_count: 1, source_count: 1,
    supporting_count: 1, contradicting_count: 0, neutral_count: 0,
  };
  it("names each kind of part", async () => {
    const { formatBreakdownPart } = await import("../claimPresentation");
    expect(formatBreakdownPart({ ...base, component: "subtype" }, t)).toBe("chronic pain (subtype)");
    expect(formatBreakdownPart({ ...base, component: "direct", entity_slug: "pain" }, t)).toBe("pain itself");
    expect(
      formatBreakdownPart(
        { ...base, component: "subgroup", entity_slug: "pain", qualifiers: [{ role_type: "target", key: "location", value: "abdominal" }] },
        t,
      ),
    ).toBe("pain, location: abdominal");
  });
});

describe("review overlap", () => {
  const t = ((k: string, o?: Record<string, unknown>) =>
    (o && "count" in o ? `${k}:${o.count}` : o && "year" in o ? `${k}(${o.year})` : k)) as never;
  it("summarises the pooled reviews and counts only voting sources", async () => {
    const { reviewOverlapSummary, independentSourceCount } = await import("../claimPresentation");
    const claim = { counted_studies: 2, lead_source_id: "s", review_count: 3, reviews_agreeing: 2,
      reviews_disagreeing: 1, set_aside_agreeing: 4, set_aside_disagreeing: 0, source_count: 8 };
    const tt = ((k: string, o?: Record<string, unknown>) =>
      (o && "agree" in o ? `${k}(${o.agree}/${o.disagree})` : (t as (k: string, o?: unknown) => string)(k, o))) as never;
    expect(reviewOverlapSummary(claim, tt)).toBe(
      "domain.reviews_pooled:3 (domain.reviews_split(2/1)) · domain.later_studies:1 · domain.earlier_studies:4");
    expect(independentSourceCount(claim)).toBe(2);
    expect(reviewOverlapSummary({ ...claim, lead_source_id: null }, t)).toBeNull();
    expect(independentSourceCount({ counted_studies: 0, source_count: 3 })).toBe(3);
    expect(reviewOverlapSummary({ ...claim, contested: true }, t)).toMatch(/^domain\.contested · /);
  });
});

describe("formatQualifier", () => {
  it("translates the key and known values, keeps unknown values as they are", async () => {
    const { formatQualifier } = await import("../claimPresentation");
    const t = ((k: string, o?: { defaultValue?: string }) =>
      ({ "claim.qualifier.severity": "sévérité", "claim.qualifier_value.serious": "grave" } as Record<string, string>)[k]
      ?? o?.defaultValue ?? k) as never;
    expect(formatQualifier({ key: "severity", value: "serious" }, t)).toBe("sévérité: grave");
    expect(formatQualifier({ key: "dose_level", value: "12.5 mg" }, t)).toBe("dose level: 12.5 mg");
  });
});
