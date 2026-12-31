/**
 * API client for explainability endpoints.
 *
 * Provides functions to fetch detailed explanations of computed inferences,
 * including source chains, confidence breakdowns, and contradiction analysis.
 */

import { apiFetch } from "./client";
import { ScopeFilter } from "./inferences";
import type { ClaimInference } from "../types/inference";
import { appendOptionalJson, buildQueryString, createSearchParams } from "./queryString";


export interface SourceContribution {
  source_id: string;
  source_title: string;
  source_authors?: string[];
  source_year?: number;
  source_kind: string;
  source_trust?: number | null;
  source_url: string;

  relation_id: string;
  relation_kind: string;
  relation_direction: string;
  relation_confidence: number;
  relation_scope?: ScopeFilter | null;
  relation_assertion?: string | null;  // assertion recorded from the source
  relation_notes?: Record<string, string> | null;

  statement_kind: string;  // finding | background | methodology | hypothesis
  within_group?: boolean;  // change inside one group (before/after), not a comparison: half weight
  evidence_weight: number;  // Weight in the claim score (0 for context statements)
  contribution_percentage: number;
}


export interface ContradictionDetail {
  supporting_sources: SourceContribution[];
  contradicting_sources: SourceContribution[];
  disagreement_score: number;
}


export interface ConfidenceFactor {
  factor: string;
  value: number;
  explanation: string;
}


export interface SummaryData {
  source_count: number;
  score: number | null;
  direction: "strong_positive" | "weak_positive" | "neutral" | "weak_negative" | "strong_negative" | "none";
  confidence_level: "high" | "moderate" | "low";
  confidence_pct: number;
  disagreement_level: "significant" | "some" | "none";
  claim_kind: string;
}

/** Compose localised prose from a SummaryData value. */
export function formatExplanationSummary(
  summary: SummaryData,
  t: (key: string, opts?: Record<string, unknown>) => string,
  countedStudies?: number,
): string {
  const direction = t(`explanation.summary_direction_${summary.direction}`);
  const confidenceLevel = t(`explanation.summary_confidence_${summary.confidence_level}`);
  const intro = t("explanation.summary_intro", {
    count: summary.source_count,
    kind: summary.claim_kind,
    direction,
    confidence_level: confidenceLevel,
    pct: summary.confidence_pct,
  });
  // A single vote cannot establish agreement between independent votes.
  if (countedStudies === 1) return intro;
  const disagreement = t(`explanation.summary_disagreement_${summary.disagreement_level}`);
  return `${intro} ${disagreement}`;
}


export interface ExplanationRead {
  entity_id: string;
  claim: ClaimInference;
  score: number | null;
  confidence: number;
  disagreement: number;

  summary: SummaryData;
  confidence_factors: ConfidenceFactor[];
  contradictions?: ContradictionDetail;
  source_chain: SourceContribution[];
  scope_filter?: ScopeFilter | null;
}


/**
 * Fetch the explanation of one claim the entity takes part in.
 *
 * @param entityId - Entity (id or slug) taking part in the claim
 * @param claimId - Claim id from the entity's claim_inferences
 * @param scopeFilter - Optional scope filter (same format as inference API)
 * @returns Summary, confidence breakdown, contradictions and the claim's source chain
 */
export function getExplanation(
  entityId: string,
  claimId: string,
  scopeFilter?: ScopeFilter
): Promise<ExplanationRead> {
  const params = createSearchParams((query) => {
    appendOptionalJson(query, "scope", scopeFilter);
  });
  return apiFetch(`/explain/claim/${entityId}/${claimId}${buildQueryString(params)}`);
}
