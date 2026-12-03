import { apiFetch } from "./client";
import {
  appendArrayParam,
  appendOptionalNumber,
  appendOptionalParam,
  buildQueryString,
  createSearchParams,
} from "./queryString";
import type { EntityRead } from "../types/entity";
export type { EntityRead } from "../types/entity";

export interface EntityWrite {
  slug: string;
  summary?: Record<string, string>;
  ui_category_id?: string;
  created_with_llm?: string;
}

export interface EntityFilters {
  ui_category_id?: string[];
  search?: string;
  clinical_effects?: string[];
  consensus_level?: string[];
  evidence_quality_min?: number;
  evidence_quality_max?: number;
  recency?: string[];
  status?: string[];
  /** Server-side order; default "relations" (most relations first). */
  sort?: EntitySort;
  limit?: number;
  offset?: number;
}

export type EntitySort = "relations" | "recent" | "name";

export interface UICategoryOption {
  id: string;
  label: Record<string, string>; // i18n: { en: "Drug", fr: "Médicament" }
}

export interface ClinicalEffectOption {
  type_id: string;
  label: Record<string, string>;
}

export interface EntityFilterOptions {
  ui_categories: UICategoryOption[];
  clinical_effects?: ClinicalEffectOption[] | null;
  consensus_levels?: string[] | null;
  evidence_quality_range?: [number, number] | null;
  year_range?: [number, number] | null;
  recency_options?: string[];
}

export interface EntityMergeResult {
  source_slug: string;
  target_slug: string;
  relations_moved: number;
  term_added: boolean;
  merge_recorded: boolean;
}

export interface EntityPrefillAlias {
  term: string;
  language: string | null;
  term_kind?: "alias" | "abbreviation" | "brand";
}

export interface EntityPrefillDraft {
  slug: string;
  display_names: Record<string, string>;
  summary: Record<string, string>;
  aliases: EntityPrefillAlias[];
  ui_category_id?: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export function listEntities(filters?: EntityFilters): Promise<PaginatedResponse<EntityRead>> {
  const params = createSearchParams((query) => {
    appendArrayParam(query, "ui_category_id", filters?.ui_category_id);
    appendOptionalParam(query, "search", filters?.search);
    appendArrayParam(query, "clinical_effects", filters?.clinical_effects);
    appendArrayParam(query, "consensus_level", filters?.consensus_level);
    appendOptionalNumber(query, "evidence_quality_min", filters?.evidence_quality_min);
    appendOptionalNumber(query, "evidence_quality_max", filters?.evidence_quality_max);
    appendArrayParam(query, "recency", filters?.recency);
    appendArrayParam(query, "status", filters?.status);
    appendOptionalParam(query, "sort", filters?.sort);
    appendOptionalNumber(query, "limit", filters?.limit);
    appendOptionalNumber(query, "offset", filters?.offset);
  });

  return apiFetch(`/entities/${buildQueryString(params)}`);
}

export function getEntity(id: string, signal?: AbortSignal): Promise<EntityRead> {
  return apiFetch(`/entities/${id}`, { signal });
}

export function createEntity(payload: EntityWrite): Promise<EntityRead> {
  return apiFetch("/entities/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function prefillEntity(payload: {
  term: string;
  user_language: string;
}): Promise<EntityPrefillDraft> {
  return apiFetch("/entities/prefill", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateEntity(id: string, payload: EntityWrite): Promise<EntityRead> {
  return apiFetch(`/entities/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteEntity(id: string): Promise<void> {
  return apiFetch(`/entities/${id}`, {
    method: "DELETE",
  });
}

export function mergeEntityInto(sourceEntityId: string, targetEntityId: string): Promise<EntityMergeResult> {
  return apiFetch(`/entities/${sourceEntityId}/merge-into/${targetEntityId}`, {
    method: "POST",
  });
}

export function getEntityFilterOptions(): Promise<EntityFilterOptions> {
  return apiFetch("/entities/filter-options");
}

export interface EntitySmartSuggestRequest {
  query: string;
  count?: number;
  user_language?: string;
}

export interface EntitySmartSuggestResponse {
  terms: string[];
  query_used: string;
}

export function smartSuggestEntities(
  payload: EntitySmartSuggestRequest
): Promise<EntitySmartSuggestResponse> {
  return apiFetch("/entities/smart-suggest", {
    method: "POST",
    body: JSON.stringify({
      query: payload.query,
      count: payload.count ?? 10,
      user_language: payload.user_language ?? "en",
    }),
  });
}

export interface HierarchyLink {
  link_id: string;
  entity_id: string;
  slug: string;
  origin: "consolidation" | "manual";
  reason?: string | null;
}

export interface EntityHierarchy {
  entity_id: string;
  parents: HierarchyLink[];
  children: HierarchyLink[];
}

/** Direct "is a kind of" parents and subtypes of an entity. */
export function getEntityHierarchy(id: string, signal?: AbortSignal): Promise<EntityHierarchy> {
  return apiFetch(`/entities/${id}/hierarchy`, { signal });
}
