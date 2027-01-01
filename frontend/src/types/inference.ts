import { RelationRead } from "./relation";
import { SourceRead } from "./source";

export interface ClaimParticipant {
  role_type: string;
  entity_id: string;
  entity_slug?: string | null;
  display_names?: Record<string, string>;  // language -> preferred name
}

/** Subgroup qualifier on a key participant, part of the claim key (a split compound
 * entity: "abdominal-pain" -> target pain, location "abdominal"). */
export interface ClaimQualifier {
  role_type: string;
  key: string;
  value: string;
}

/** One part of a roll-up claim: the entity itself, one of its subtypes, or a subgroup. */
export interface ClaimBreakdownItem {
  component: "direct" | "subtype" | "subgroup" | "aspect" | "instrument";
  entity_id: string;
  entity_slug?: string | null;
  display_names?: Record<string, string>;
  qualifiers: ClaimQualifier[];
  score: number | null;
  finding_count: number;
  source_count: number;
  supporting_count: number;
  contradicting_count: number;
  neutral_count: number;
}

/**
 * Aggregated evidence for one claim (relation kind + key participants) across sources.
 * score: weighted mean of findings (+1 supports, 0 null finding, -1 contradicts),
 * weight = source trust × relation confidence; context statements weigh 0.
 */
export interface ClaimInference {
  claim_id: string;
  kind: string;
  participants: ClaimParticipant[];
  comparators: ClaimParticipant[];
  comparator_category: "placebo" | "active" | "unspecified";  // part of the claim key
  /** Comparator written as free text when no entity was linked ("usual care"). */
  comparator_texts?: string[];
  /** Findings reporting a change inside one group (before/after): half weight. */
  within_group_count?: number;
  qualifiers?: ClaimQualifier[];  // subgroup qualifiers, part of the claim key
  score: number | null;  // [-1, 1]
  coverage: number;  // Sum of finding weights
  confidence: number;  // [0, 1)
  disagreement: number;  // [0, 1]
  finding_count: number;
  context_count: number;
  source_count: number;
  supporting_count: number;
  contradicting_count: number;
  neutral_count: number;
  relation_ids: string[];
  /** Review overlap: with an evidence synthesis the reviews make one weighted vote (lead =
   * the heaviest review) and primary studies after the latest one vote on their own;
   * counted_studies = number of votes, 0 when the rule was not applied; set_aside_* =
   * earlier primary studies, covered by the reviews. */
  counted_studies?: number;
  lead_source_id?: string | null;
  lead_design?: string | null;
  lead_year?: number | null;
  set_aside_agreeing?: number;
  review_count?: number;
  reviews_agreeing?: number;
  reviews_disagreeing?: number;
  set_aside_disagreeing?: number;
  /** The pooled reviews diverge (weight on both sides): their vote counts as mixed. */
  contested?: boolean;
  breakdown?: ClaimBreakdownItem[];  // roll-up claims only
}

export interface InferenceRead {
  entity_id: string;
  /** Display names (language -> name) of the entities named in the relations. */
  entity_names?: Record<string, Record<string, string>>;
  relations_by_kind: Record<string, RelationRead[]>;
  claim_inferences?: ClaimInference[];
  /** The entity read with its subtypes and subgroups, summed with a per-part breakdown. */
  rollup_claims?: ClaimInference[];
}

export interface GraphEdge extends Pick<RelationRead, "id" | "source_id" | "direction" | "scope" | "passage"> {
  roles: Pick<RelationRead["roles"][number], "entity_id" | "role_type" | "entity_slug">[];
}

export interface TopicGraphRead {
  entity_id: string;
  snapshot: string;
  claim_inferences: ClaimInference[];
  relations_by_kind: Record<string, GraphEdge[]>;
  study_rows: RelationRead[];
}

export type TopicRead = TopicGraphRead | InferenceRead;

export interface EvidenceItemRead extends RelationRead {
  source?: SourceRead | null;
}

export interface RelationKindSummaryRead {
  kind: string;
  relation_count: number;
  average_confidence: number;
  supporting_count: number;
  contradicting_count: number;
  neutral_count: number;
}

export interface DisagreementGroupRead {
  kind: string;
  supporting: EvidenceItemRead[];
  contradicting: EvidenceItemRead[];
  confidence: number;
}

export interface InferenceStatsRead {
  total_relations: number;
  unique_sources_count: number;
  average_confidence: number;
  confidence_count: number;
  high_confidence_count: number;
  low_confidence_count: number;
  contradiction_count: number;
  relation_type_count: number;
}

export interface InferenceDetailRead extends InferenceRead {
  stats: InferenceStatsRead;
  relation_kind_summaries: RelationKindSummaryRead[];
  evidence_items: EvidenceItemRead[];
  disagreement_groups: DisagreementGroupRead[];
}

export interface EntityAISynthesisRequest {
  user_language: string;
  scope_filter?: Record<string, string | number | boolean> | null;
}

export interface EntityAISynthesisRead {
  entity_id: string;
  entity_slug: string;
  synthesis: string;
  key_points: string[];
  limitations: string[];
  evidence_note: string;
  general_knowledge_note?: string | null;
  source_relation_count: number;
  source_count: number;
  generated_with_llm: string;
  token_usage: Record<string, number>;
}

/** Treatment findings on one outcome domain (pain, sleep...): one vote per study,
 * a breakdown per outcome (component "aspect" | "instrument"). */
export interface DomainClaim {
  claim_id: string;
  domain_key: string;
  domain_labels: Record<string, string>;
  kind: string;
  participants: ClaimParticipant[];
  /** Subgroup of the claim (adverse events: severity serious). */
  qualifiers?: ClaimQualifier[];
  comparators: ClaimParticipant[];
  comparator_category: ClaimInference["comparator_category"];
  comparator_texts?: string[];
  score: number | null;
  coverage: number;
  confidence: number;
  disagreement: number;
  finding_count: number;
  /** Findings reporting a change inside one group (before/after): half weight. */
  within_group_count?: number;
  source_count: number;
  supporting_studies: number;
  contradicting_studies: number;
  neutral_studies: number;
  mixed_studies: number;
  /** Review overlap: with an evidence synthesis, only the most recent one (the lead) and
   * later primary studies vote; the other sources are set aside. */
  counted_studies: number;
  lead_source_id: string | null;
  lead_design: string | null;
  lead_year: number | null;
  set_aside_agreeing: number;
  review_count?: number;
  reviews_agreeing?: number;
  reviews_disagreeing?: number;
  set_aside_disagreeing: number;
  contested?: boolean;
  breakdown: ClaimBreakdownItem[];
  relation_ids: string[];
}

/** A claim on a composite outcome (FIQ, quality of life), never counted in a domain. */
export interface CompositeClaim {
  claim: ClaimInference;
  covers: string[];
}

export interface DomainReadingRead {
  domains: DomainClaim[];
  composites: CompositeClaim[];
}
