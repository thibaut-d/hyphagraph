import { apiFetch } from "./client";

/** The dossier a person carries in a file: see backend/app/schemas/workshop.py. */
export interface Group {
  mean: number | null;
  spread: number | null;
  size: number | null;
}

export interface Start {
  mean: number | null;
  sd: number | null;
}

export const SPREAD_KINDS = ["sd", "se", "unknown"] as const;
export const DIRECTIONS = ["worse", "better", "unknown"] as const;
export const COUNTED = ["one_per_person", "several_per_person", "unknown"] as const;
export const READINGS = ["none", "title", "abstract", "full_text"] as const;

export interface Figures {
  intervention: Group;
  comparator: Group;
  /** Intervention, then comparator. */
  start: [Start, Start] | null;
  spread_kind: (typeof SPREAD_KINDS)[number];
  high_means: (typeof DIRECTIONS)[number];
  counted: (typeof COUNTED)[number];
  adjusted: boolean | null;
  measure: string;
  timepoint: string;
  document: string;
  location: string;
  note: string;
}

export type Decision = "pending" | "included" | "excluded";

export interface Study {
  key: string;
  label: string;
  /** Title and type recorded in AlgiaGraph. Absent from older files. */
  title?: string;
  study_design?: string | null;
  pmid: string | null;
  doi: string | null;
  registry: string | null;
  source_id: string | null;
  /** Key of another study. */
  same_trial_as: string | null;
  reading: (typeof READINGS)[number];
  planned: string;
  reported: string;
  decision: Decision;
  reason: string;
  figures: Figures | null;
}

export interface LiteratureSearch {
  database: string;
  query: string;
  day: string;
  results: number | null;
}

export const QUESTION_FIELDS = ["text", "population", "intervention", "comparator", "outcome", "timepoint"] as const;
export type Question = Record<(typeof QUESTION_FIELDS)[number], string>;

export interface Dossier {
  format: "algiagraph-dossier";
  version: 1;
  kind: "meta_analysis";
  name: string;
  question: Question;
  searches: LiteratureSearch[];
  studies: Study[];
  /** Included studies left out of the calculation. */
  removed: string[];
  method: "hedges-dl-hk-1";
}

export const LEFT_OUT_REASONS = [
  "no_figures", "missing_value", "missing_size", "missing_spread", "unknown_spread_kind",
  "unknown_direction", "unknown_unit", "several_per_person", "zero_variance",
  "implausible", "removed",
] as const;
export type LeftOutReason = (typeof LEFT_OUT_REASONS)[number];

/** Negative favours the intervention. */
export interface Effect {
  key: string;
  value: number;
  low: number;
  high: number;
  weight: number | null;
  start_gap: number | null;
}

export interface Combined {
  studies: number;
  people: number;
  value: number;
  low: number;
  high: number;
  cautious_low: number;
  cautious_high: number;
  i2: number;
  tau2: number;
  q: number;
}

export interface MetaResult {
  method: string;
  effects: Effect[];
  left_out: { key: string; reason: LeftOutReason }[];
  pending: number;
  combined: Combined | null;
  refusal: "too_few" | "same_trial_twice" | null;
  repeated: string[];
  mixed_adjustment: boolean;
  without: { key: string; combined: Combined | null }[];
}

/** Nothing is kept by the server. */
export function computeMetaAnalysis(dossier: Dossier): Promise<MetaResult> {
  return apiFetch("/workshop/meta-analysis", { method: "POST", body: JSON.stringify(dossier) });
}
