import { apiFetch } from "./client";
import { appendOptionalNumber, appendOptionalParam, buildQueryString, createSearchParams } from "./queryString";
import type { PublicationNotice } from "../types/source";

/** What is new on a subject: see backend/app/services/watch_service.py. */
export interface WatchSubject {
  id: string;
  slug: string;
  display_names: Record<string, string>;
}

export interface WatchChosenSubject extends WatchSubject {
  /** Its subtypes, whether or not they are included. */
  narrower: WatchSubject[];
}

export interface WatchSubjectOption extends WatchSubject {
  category: Record<string, string> | null;
  /** Other name that matched the search, when no displayed name did. */
  matched: string | null;
  recent_count: number;
}

export interface WatchParticipant {
  entity_id: string;
  role_type: string;
  entity_slug: string | null;
  display_names: Record<string, string>;
}

export interface WatchSource {
  id: string;
  title: string;
  year: number | null;
  journal: string | null;
  study_design: string | null;
  /** Day the article entered PubMed; null when only the year is known. */
  pubmed_date: string | null;
  publication_notice?: PublicationNotice | null;
}

export interface WatchFinding {
  kind: string | null;
  participants: WatchParticipant[];
  directions: Record<string, number>;
  relation_ids: string[];
}

export interface WatchPublication {
  source: WatchSource;
  findings: WatchFinding[];
}

export interface WatchChange {
  relation_id: string;
  kind: string | null;
  participants: WatchParticipant[];
  previous_direction: string;
  direction: string;
  changed_at: string;
}

export interface WatchReading {
  source: WatchSource;
  changes: WatchChange[];
}

export interface WatchPage<T> {
  subjects: WatchChosenSubject[];
  since: string;
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export type WatchReadingsPage = WatchPage<WatchReading> & { change_total: number };

export const WATCH_PERIODS = [1, 3, 6, 12, 24] as const;
export type WatchPeriod = (typeof WATCH_PERIODS)[number];

export const WATCH_DESIGNS = [
  "meta_analysis", "systematic_review", "review", "trial", "guideline", "other",
] as const;

export interface WatchFilters {
  /** Slugs, so that a shared address stays readable. */
  subjects: string[];
  link: "any" | "all";
  /** Also the subtypes of each subject. */
  narrower: boolean;
  months: WatchPeriod;
  design: string;
}

function query(filters: WatchFilters, limit: number, offset: number): string {
  return buildQueryString(createSearchParams((params) => {
    filters.subjects.forEach((subject) => params.append("subject", subject));
    appendOptionalParam(params, "link", filters.link);
    if (!filters.narrower) params.set("narrower", "false");
    appendOptionalNumber(params, "months", filters.months);
    appendOptionalParam(params, "design", filters.design);
    appendOptionalNumber(params, "limit", limit);
    appendOptionalNumber(params, "offset", offset);
  }));
}

export function listWatchPublications(
  filters: WatchFilters, limit: number, offset: number,
): Promise<WatchPage<WatchPublication>> {
  return apiFetch(`/watch/publications${query(filters, limit, offset)}`);
}

export function listWatchReadings(filters: WatchFilters, limit: number, offset: number): Promise<WatchReadingsPage> {
  return apiFetch(`/watch/readings${query(filters, limit, offset)}`);
}

export function searchWatchSubjects(text: string, signal?: AbortSignal): Promise<WatchSubjectOption[]> {
  const params = createSearchParams((search) => appendOptionalParam(search, "query", text));
  return apiFetch(`/watch/subjects${buildQueryString(params)}`, { signal });
}
