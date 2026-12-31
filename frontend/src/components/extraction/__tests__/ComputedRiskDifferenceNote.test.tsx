import { render } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { describe, expect, it, vi } from "vitest";

import en from "../../../i18n/en.json";
import fr from "../../../i18n/fr.json";
import type { ExtractedRelationEvidenceContext } from "../../../types/extraction";
import { ComputedRiskDifferenceNote } from "../ComputedRiskDifferenceNote";

// The shared setup mocks translations; this test checks the real sentences.
vi.unmock("react-i18next");

const excess: ExtractedRelationEvidenceContext = {
  statement_kind: "finding",
  finding_polarity: "supports",
  arm_counts: { agent_events: 93, agent_total: 186, control_events: 28, control_total: 184 },
  computed_risk_difference: {
    method: "newcombe_wilson_95",
    difference: 0.3478,
    ci_low: 0.2561,
    ci_high: 0.4322,
    reported_polarity: "uncertain",
  },
};

async function textOf(evidenceContext: ExtractedRelationEvidenceContext | null, lng = "en") {
  const i18n = createInstance();
  await i18n.use(initReactI18next).init({
    lng,
    resources: { en: { translation: en }, fr: { translation: fr } },
    interpolation: { escapeValue: false },
  });
  const { container } = render(
    <I18nextProvider i18n={i18n}>
      <ComputedRiskDifferenceNote evidenceContext={evidenceContext} />
    </I18nextProvider>,
  );
  return container.textContent;
}

describe("ComputedRiskDifferenceNote", () => {
  it("shows the counts, the interval and why the harm is supported", async () => {
    expect(await textOf(excess)).toBe(
      "Computed from printed counts: 93/186 versus 28/184, difference +34.8 percentage points (95% interval +25.6 to +43.2). Clear excess: counted as supporting the harm.",
    );
    expect(await textOf(excess, "fr")).toContain("93/186 contre 28/184, écart de +34,8 points");
  });

  it("does not present an interval that includes zero as an excess", async () => {
    const text = await textOf({
      ...excess,
      finding_polarity: "uncertain",
      computed_risk_difference: { ...excess.computed_risk_difference!, ci_low: -0.02 },
    });
    expect(text).toContain("No clear excess: left uncertain.");
  });

  it("renders nothing without a calculation", async () => {
    expect(await textOf(null)).toBe("");
    expect(await textOf({ ...excess, computed_risk_difference: null })).toBe("");
  });
});
