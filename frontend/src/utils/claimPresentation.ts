import type { ClaimBreakdownItem, ClaimInference, ClaimParticipant } from "../types/inference";

type Translate = (key: string, options?: Record<string, unknown>) => string;

const SUBJECT_ROLES = ["agent", "biomarker", "measured_by"];
const OBJECT_ROLES = ["target", "outcome"];
const CONTEXT_ROLES = ["condition"];

/** Name in the interface language, then English, then the slug. */
export function participantName(p: ClaimParticipant, language?: string): string {
  const names = p.display_names ?? {};
  const base = language?.split("-")[0];
  return (base && names[base]) || names.en || p.entity_slug || p.entity_id;
}

function humanize(value: string): string {
  return value.replace(/[_-]+/g, " ");
}

/** "pain (location: abdominal)" when the claim is about a subgroup of the participant. */
function qualifiedName(claim: ClaimInference, p: ClaimParticipant, t: Translate, language?: string): string {
  const name = participantName(p, language);
  const qualifiers = (claim.qualifiers ?? []).filter((q) => q.role_type === p.role_type);
  if (!qualifiers.length) return name;
  const detail = qualifiers
    .map((q) => `${t(`claim.qualifier.${q.key}`, { defaultValue: humanize(q.key) })}: ${q.value}`)
    .join(", ");
  return `${name} (${detail})`;
}

function names(claim: ClaimInference, roles: string[], t: Translate, language?: string): string {
  return claim.participants
    .filter((p) => roles.includes(p.role_type))
    .map((p) => qualifiedName(claim, p, t, language))
    .join(", ");
}

/** "ssris treats pain — in fibromyalgia" (localised verb and connector). */
export function formatClaimStatement(claim: ClaimInference, t: Translate, language?: string): string {
  const subject = names(claim, SUBJECT_ROLES, t, language);
  const object = names(claim, OBJECT_ROLES, t, language);
  const condition = names(claim, CONTEXT_ROLES, t, language);
  const verb = t(`claim.kind.${claim.kind}`, { defaultValue: humanize(claim.kind) });

  let statement: string;
  if (subject && object) {
    statement = `${subject} ${verb} ${object}`;
  } else {
    const others = claim.participants
      .filter((p) => !CONTEXT_ROLES.includes(p.role_type) || !object)
      .map((p) => qualifiedName(claim, p, t, language))
      .join(", ");
    statement = `${verb}: ${others}`;
  }

  if (condition && !statement.includes(condition)) {
    statement += ` — ${t("claim.in_condition", { defaultValue: "in {{condition}}", condition })}`;
  }
  return statement;
}

/** What the claim is compared with: "vs placebo", "vs exercise, acupuncture", or
 * "comparator not stated". The comparator type is part of the claim's identity. */
export function formatClaimComparators(
  claim: Pick<ClaimInference, "comparators" | "comparator_category">,
  t: Translate,
  language?: string,
): string | null {
  if (claim.comparators.length) {
    return t("claim.versus", {
      defaultValue: "vs {{comparators}}",
      comparators: claim.comparators.map((c) => participantName(c, language)).join(", "),
    });
  }
  if (claim.comparator_category === "unspecified") {
    return t("claim.comparator_unspecified", { defaultValue: "comparator not stated" });
  }
  return null;
}

export function claimPath(entityRef: string, claimId: string): string {
  return `/entities/${entityRef}/claims/${claimId}`;
}

/** "chronic-pain (subtype)", "pain — location: abdominal", "pain itself". */
export function formatBreakdownPart(part: ClaimBreakdownItem, t: Translate, language?: string): string {
  const name = participantName({ role_type: "", ...part }, language);
  if (part.component === "direct") {
    return t("claim.part_direct", { defaultValue: "{{name}} itself", name });
  }
  if (part.component === "subtype") {
    return t("claim.part_subtype", { defaultValue: "{{name}} (subtype)", name });
  }
  const detail = part.qualifiers
    .map((q) => `${t(`claim.qualifier.${q.key}`, { defaultValue: humanize(q.key) })}: ${q.value}`)
    .join(", ");
  return t("claim.part_subgroup", { defaultValue: "{{name}}, {{detail}}", name, detail });
}

type OverlapFields = Pick<ClaimInference, "counted_studies" | "lead_source_id" | "lead_design" | "lead_year"
  | "set_aside_agreeing" | "set_aside_disagreeing" | "contested">;

/** "meta-analysis (2013) · 1 later study · 4 other sources agreeing", or null when the
 * claim has no evidence synthesis (review overlap, backend inference/review_overlap.py). */
export function reviewOverlapSummary(claim: OverlapFields, t: Translate): string | null {
  if (!claim.lead_source_id) return null;
  const design = claim.lead_design === "systematic_review" ? "systematic_review" : "meta_analysis";
  const parts = [t(`domain.lead.${design}`, { year: claim.lead_year ?? "?" })];
  const later = (claim.counted_studies ?? 1) - 1;
  if (later > 0) parts.push(t("domain.later_studies", { count: later }));
  if (claim.set_aside_agreeing) parts.push(t("domain.set_aside_agreeing", { count: claim.set_aside_agreeing }));
  if (claim.set_aside_disagreeing) parts.push(t("domain.set_aside_disagreeing", { count: claim.set_aside_disagreeing }));
  if (claim.contested) parts.unshift(t("domain.contested"));
  return parts.join(" · ");
}

/** Sources that actually vote: fewer than source_count when reviews overlap. */
export function independentSourceCount(claim: Pick<ClaimInference, "counted_studies" | "source_count">): number {
  return claim.counted_studies || claim.source_count;
}
