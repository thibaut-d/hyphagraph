import { apiFetch } from './client';

export type TrialLabel = { fr: string; en: string };
export type Observation = { mean: number | null; sd: number | null };
export type TrialVisit = {
  anchor: 'baseline' | 'treatment_end';
  months_after: number;
  observations: Record<string, Observation>;
};
export type TrialFigure = {
  review: string;
  author: string;
  figure: string;
  subgroup: string | null;
  reference: number;
  smd: number;
  method: 'change_g' | 'endpoint_d';
  link: 'explicit' | 'candidate';
  changes: Record<string, Observation> | null;
  change_visit: string | null;
};
export type TrialContrast = {
  measure: string;
  intervention: string;
  comparator: string;
  default_visit: string;
  check_visits: string[];
  figures: TrialFigure[];
  caveat: TrialLabel;
};
export type TrialRecord = {
  revision: number;
  pmid: string;
  doi: string;
  design: TrialLabel;
  duration: { sessions: number; min_weeks: number; max_weeks: number };
  arms: Record<string, { label: TrialLabel; size: number | null }>;
  measures: Record<
    string,
    {
      outcome: string;
      instrument: string;
      label: TrialLabel;
      row: string;
      table: number;
      page: number;
      visits: Record<string, TrialVisit>;
    }
  >;
  contrasts: Record<string, TrialContrast>;
};
export type TrialEstimate = {
  review: string;
  value: number | null;
  agrees: boolean | null;
  reason:
    | 'outside_scope'
    | 'missing_value'
    | 'missing_size'
    | 'missing_sd'
    | 'zero_variance'
    | 'change_mismatch'
    | 'different_visit'
    | null;
};
export type TrialExplanation = {
  trial: TrialRecord;
  validation: 'unreviewed';
  checks: Record<
    string,
    Record<string, { changes: Record<string, number | null>; estimates: TrialEstimate[] }>
  >;
};
export const getTrialExplanation = (pmid: string, signal: AbortSignal) =>
  apiFetch<TrialExplanation | null>('/explain/trials/' + encodeURIComponent(pmid), { signal });
