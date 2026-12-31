import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { I18nextProvider } from "react-i18next";
import { createInstance } from "i18next";

import en from "../../i18n/en.json";
import fr from "../../i18n/fr.json";
import { InferenceBlock } from "../InferenceBlock";

vi.unmock("react-i18next");

describe("Reading a single neutral finding", () => {
  it.each(["fr", "en", "defaults"])("identifies the claim before its evaluation in %s", async (locale) => {
    const i18n = createInstance();
    const french = locale === "fr";
    await i18n.init({
      lng: french ? "fr" : "en",
      fallbackLng: false,
      resources: locale === "defaults" ? {} : { en: { translation: en }, fr: { translation: fr } },
      interpolation: { escapeValue: false },
    });
    const inference = {
      entity_id: "therapy",
      claim_inferences: [
        {
          claim_id: "harms",
          kind: "causes",
          participants: [
            { role_type: "agent", entity_id: "therapy", entity_slug: "THC" },
            { role_type: "target", entity_id: "reaction", entity_slug: "adverse-effects" },
          ],
          comparators: [],
          comparator_category: "unspecified" as const,
          score: 0,
          coverage: 1,
          confidence: 0.9,
          disagreement: 0,
          finding_count: 1,
          context_count: 0,
          source_count: 1,
          supporting_count: 0,
          contradicting_count: 0,
          neutral_count: 1,
          relation_ids: ["review"],
        },
      ],
      relations_by_kind: {},
    };
    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <InferenceBlock inference={inference} />
        </MemoryRouter>
      </I18nextProvider>,
    );
    const label = screen.getByText(french ? "Hypothèse examinée" : "Claim under review");
    const statement = label.nextElementSibling!;
    expect(statement.tagName).toBe("H6");
    expect(statement).toHaveTextContent(/THC/i);
    const reading = screen.getByText(
      french
        ? "Un résultat neutre ne démontre pas une absence d’effet."
        : "Neutral evidence does not establish that there is no effect.",
    );
    const comparison = screen.getByText(french ? "comparateur non précisé" : "comparator not stated");
    expect(statement.nextElementSibling).toBe(comparison);
    expect(comparison.nextElementSibling).toBe(reading);
    expect(screen.getByText(
      french ? "0 pour · 1 neutre(s) · 0 contre" : "0 supporting · 1 neutral · 0 contradicting",
    )).toBeVisible();
  });
});
