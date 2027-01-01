import type { Dossier, MetaResult, Study } from "../api/workshop";
import { addStudy, emptyFigures } from "../utils/dossier";
import { emptyDossier } from "../utils/dossierFile";

/** Two included studies with complete figures. */
export function twoStudies(change: Partial<Study> = {}): Dossier {
  const figures = {
    ...emptyFigures(),
    intervention: { mean: 2.5, spread: 1.5, size: 20 }, comparator: { mean: 3, spread: 1, size: 21 },
    spread_kind: "sd", high_means: "worse", counted: "one_per_person", adjusted: false, document: "Article",
  } as const;
  const base = { ...emptyDossier(), name: "Piscine ou terre" };
  const one = addStudy(base, { label: "Lund 2008", decision: "included", figures, ...change });
  return addStudy(one, { label: "Assar 2020", decision: "included", figures });
}

export function resultOf(change: Partial<MetaResult> = {}): MetaResult {
  const combined = {
    studies: 2, people: 82, value: -0.3242, low: -0.5563, high: -0.092, cautious_low: -0.5921, cautious_high: -0.0562,
    i2: 43.9, tau2: 0.0535, q: 16.05,
  };
  const effect = { value: -0.32, low: -0.9, high: 0.3, weight: 50, start_gap: 0.25 };
  return {
    method: "hedges-dl-hk-1", effects: [{ key: "lund-2008", ...effect }, { key: "assar-2020", ...effect }],
    left_out: [], pending: 0, combined, refusal: null, repeated: [], mixed_adjustment: false,
    without: [{ key: "lund-2008", combined: null }, { key: "assar-2020", combined: null }], ...change,
  };
}
