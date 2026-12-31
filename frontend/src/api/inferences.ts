import { apiFetch } from "./client";
import {
  ClaimInference,
  DomainReadingRead,
  EntityAISynthesisRead,
  EntityAISynthesisRequest,
  InferenceDetailRead,
  InferenceRead,
  TopicGraphRead,
} from "../types/inference";
import { appendOptionalJson, buildQueryString, createSearchParams } from "./queryString";

export function getTopicGraph(entity: string): Promise<TopicGraphRead> {
  return apiFetch(`/inferences/entity/${entity}/graph`);
}

export function getGraphEvidence(graph: TopicGraphRead, claims: string[], signal: AbortSignal) {
  const params = new URLSearchParams({ snapshot: graph.snapshot });
  for (const id of claims) params.append("claim", id);
  return apiFetch<{
    entity_id: string;
    snapshot: string;
    rows: TopicGraphRead["study_rows"];
  }>(`/inferences/entity/${graph.entity_id}/graph/evidence?${params}`, { signal });
}

export type ScopeFilterValue = string | number | boolean;

export interface ScopeFilter {
  [key: string]: ScopeFilterValue;
}

export function getInferenceForEntity(
  entityId: string,
  scopeFilter?: ScopeFilter
): Promise<InferenceRead> {
  const params = createSearchParams((query) => {
    appendOptionalJson(query, "scope", scopeFilter);
  });
  return apiFetch(`/inferences/entity/${entityId}${buildQueryString(params)}`);
}

/** Claims summed over the entity's subtypes and subgroups, with a per-part breakdown.
 * Slower than the main reading (it reads every subtype's relations): load it after. */
export function getRollupClaimsForEntity(
  entityId: string,
  scopeFilter?: ScopeFilter
): Promise<ClaimInference[]> {
  const params = createSearchParams((query) => {
    appendOptionalJson(query, "scope", scopeFilter);
  });
  return apiFetch(`/inferences/entity/${entityId}/rollups${buildQueryString(params)}`);
}

/** Treatment findings read by outcome domain (pain, sleep, fatigue...), one vote per
 * study and domain; composites (FIQ, quality of life) apart. Load it after the main reading. */
export function getDomainReadingForEntity(
  entityId: string,
  signal?: AbortSignal
): Promise<DomainReadingRead> {
  return apiFetch(`/inferences/entity/${entityId}/domains`, { signal });
}

export function getInferenceDetailForEntity(
  entityId: string,
  scopeFilter?: ScopeFilter
): Promise<InferenceDetailRead> {
  const params = createSearchParams((query) => {
    appendOptionalJson(query, "scope", scopeFilter);
  });
  return apiFetch(`/inferences/entity/${entityId}/detail${buildQueryString(params)}`);
}

export function generateEntityAISynthesis(
  entityId: string,
  payload: EntityAISynthesisRequest,
): Promise<EntityAISynthesisRead> {
  return apiFetch(`/inferences/entity/${entityId}/ai-synthesis`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
