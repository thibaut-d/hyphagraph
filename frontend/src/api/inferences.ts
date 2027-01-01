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

/** The server sends each entity's names once; put them on the roles that every view reads. */
function withRoleNames<T extends InferenceRead | InferenceDetailRead>(reading: T): T {
  const names = reading.entity_names ?? {};
  const groups = [
    ...Object.values(reading.relations_by_kind ?? {}),
    ...("evidence_items" in reading ? [reading.evidence_items ?? []] : []),
    ...("disagreement_groups" in reading
      ? (reading.disagreement_groups ?? []).flatMap((group) => [group.supporting, group.contradicting])
      : []),
  ];
  for (const role of groups.flat().flatMap((relation) => relation.roles)) {
    role.display_names ??= names[role.entity_id];
  }
  return reading;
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
  return apiFetch<InferenceRead>(`/inferences/entity/${entityId}${buildQueryString(params)}`).then(withRoleNames);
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
  return apiFetch<InferenceDetailRead>(`/inferences/entity/${entityId}/detail${buildQueryString(params)}`).then(withRoleNames);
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
