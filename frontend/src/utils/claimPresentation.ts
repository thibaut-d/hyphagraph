import type { ClaimBreakdownItem, ClaimInference, ClaimParticipant } from "../types/inference";
import graphConcepts from "../i18n/graphConcepts.json";

type Translate = (key: string, options?: Record<string, unknown>) => string;

type Statement = Pick<ClaimInference, "kind" | "participants" | "qualifiers">;

const SUBJECT_ROLES = ["agent", "biomarker", "measured_by"];
const OBJECT_ROLES = ["target", "outcome"];
const CONTEXT_ROLES = ["condition"];

// These captions name the concept itself. A study heading includes a
// population or outcome that may not apply to other branches of the graph.
const conceptNames: Record<string, {fr:string;en:string}> = graphConcepts;

export function participantName(p: ClaimParticipant, language?: string): string {
  const names = p.display_names ?? {};
  const base = language?.split("-")[0];
  const slug = p.entity_slug;
  const caption = slug ? conceptNames[slug] : undefined;
  return (base && names[base]) || names.en || caption?.[base === "fr" ? "fr" : "en"] ||
    (slug ? humanize(slug) : p.entity_id);
}

/** The entity's name as its reading gives it; its slug in words when it has none. */
export function entityName(
  entity: { id: string; slug: string },
  names: Record<string, Record<string, string>> | undefined,
  language?: string,
): string {
  return participantName(
    { role_type: "", entity_id: entity.id, entity_slug: entity.slug, display_names: names?.[entity.id] },
    language,
  );
}

function humanize(value: string): string {
  return value.replace(/[_-]+/g, " ");
}

/** "sévérité : grave": the key and, for the common values, the value translated. */
export function formatQualifier(q: { key: string; value: string }, t: Translate): string {
  const key = t(`claim.qualifier.${q.key}`, { defaultValue: humanize(q.key) });
  const value = /[.:]/.test(q.value) ? q.value : t(`claim.qualifier_value.${q.value}`, { defaultValue: q.value });
  return `${key}: ${value}`;
}

/** "pain (location: abdominal)" when the claim is about a subgroup of the participant. */
export function qualifiedName(claim: Statement, p: ClaimParticipant, t: Translate, language?: string): string {
  const name = participantName(p, language);
  const qualifiers = (claim.qualifiers ?? []).filter((q) => q.role_type === p.role_type);
  if (!qualifiers.length) return name;
  const detail = qualifiers
    .map((q) => formatQualifier(q, t))
    .join(", ");
  return `${name} (${detail})`;
}

/** Who the statement is about, and what it says it about, when no agent is recorded. */
function partiesWithoutAgent(claim: Statement): [ClaimParticipant[], ClaimParticipant[]] {
  const first = (roles: string[], except: ClaimParticipant[] = []) => {
    const role = roles.find((r) => claim.participants.some((p) => p.role_type === r && !except.includes(p)));
    return claim.participants.filter((p) => p.role_type === role);
  };
  if (claim.kind === "prevalence_in") {
    const found = first(OBJECT_ROLES);
    return [found, first(["study_group", "population", "condition"], found)];
  }
  if (claim.kind === "affects_population") {
    return [first(["condition", "target"]), first(["population", "study_group"])];
  }
  const subject = first(["subject", "mechanism", "condition", "study_group", "population"]);
  return [subject, first([...OBJECT_ROLES, "mechanism", "condition", "population"], subject)];
}

/** "ssris treats pain — in fibromyalgia" (localised verb and connector). */
export function formatClaimStatement(claim: Statement, t: Translate, language?: string): string {
  const withRole = (roles: string[]) => claim.participants.filter((p) => roles.includes(p.role_type));
  const names = (participants: ClaimParticipant[]) =>
    participants.map((p) => qualifiedName(claim, p, t, language)).join(", ");

  let subject = withRole(SUBJECT_ROLES);
  let object = withRole(OBJECT_ROLES);
  let rest: ClaimParticipant[] = [];
  if (subject.length && !object.length) {
    object = withRole(["mechanism"]);
    if (!object.length) object = withRole(CONTEXT_ROLES);
    if (!object.length) object = withRole(["population"]);
  } else if (!subject.length) {
    [subject, object] = partiesWithoutAgent(claim);
    rest = claim.participants.filter((p) =>
      !subject.includes(p) && !object.includes(p) && !CONTEXT_ROLES.includes(p.role_type));
  }

  if (!subject.length || !object.length) {
    const kind = t(`relations.kinds.${claim.kind}`, { defaultValue: humanize(claim.kind) });
    return `${names(claim.participants)} (${kind})`;
  }

  const verb = t(`claim.kind.${claim.kind}`, { defaultValue: humanize(claim.kind) });
  const parts = [`${names(subject)} ${verb} ${names(object)}`];
  const condition = names(withRole(CONTEXT_ROLES).filter((p) => !subject.includes(p) && !object.includes(p)));
  if (condition) parts.push(t("claim.in_condition", { defaultValue: "in {{condition}}", condition }));
  if (rest.length) parts.push(names(rest));
  return parts.join(" — ");
}

/** Every finding is a change inside one group and no comparator is recorded. */
export function isWithinOneGroup(
  claim: Pick<ClaimInference, "comparator_category" | "within_group_count" | "finding_count">,
): boolean {
  return claim.comparator_category === "unspecified" && claim.finding_count > 0 &&
    claim.within_group_count === claim.finding_count;
}

/** What the claim is compared with: "vs placebo", "vs exercise, acupuncture", the
 * comparator as written in the article ("vs usual care"), "result within one group"
 * when every finding is one, or "comparator not stated".
 * The comparator type is part of the claim's identity. */
export function formatClaimComparators(
  claim: Pick<ClaimInference, "comparators" | "comparator_category" | "comparator_texts" | "within_group_count" | "finding_count">,
  t: Translate,
  language?: string,
): string | null {
  if (claim.comparators.length) {
    return t("claim.versus", {
      defaultValue: "vs {{comparators}}",
      comparators: claim.comparators.map((c) => participantName(c, language)).join(", "),
    });
  }
  if (claim.comparator_texts?.length) {
    return t("claim.versus", { defaultValue: "vs {{comparators}}", comparators: claim.comparator_texts.join("; ") });
  }
  if (isWithinOneGroup(claim)) {
    return t("claim.comparator_one_group", { defaultValue: "result within one group" });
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
    .map((q) => formatQualifier(q, t))
    .join(", ");
  return t("claim.part_subgroup", { defaultValue: "{{name}}, {{detail}}", name, detail });
}

type OverlapFields = Pick<ClaimInference, "counted_studies" | "lead_source_id" | "set_aside_agreeing"
  | "set_aside_disagreeing" | "review_count" | "reviews_agreeing" | "reviews_disagreeing" | "contested">;

/** "4 reviews pooled (3 with the result, 1 against) · 1 later study · 5 earlier studies
 * covered by the reviews", or null when the claim has no evidence synthesis (review overlap:
 * the reviews make one weighted vote, backend inference/review_overlap.py). */
export function reviewOverlapSummary(claim: OverlapFields, t: Translate): string | null {
  if (!claim.lead_source_id) return null;
  const reviews = claim.review_count ?? 1;
  let pooled = t("domain.reviews_pooled", { count: reviews });
  if (reviews > 1 && claim.reviews_disagreeing) {
    pooled += ` (${t("domain.reviews_split", { agree: claim.reviews_agreeing ?? 0, disagree: claim.reviews_disagreeing })})`;
  }
  const parts = [pooled];
  const later = (claim.counted_studies ?? 1) - 1;
  if (later > 0) parts.push(t("domain.later_studies", { count: later }));
  const earlier = (claim.set_aside_agreeing ?? 0) + (claim.set_aside_disagreeing ?? 0);
  if (earlier) parts.push(t("domain.earlier_studies", { count: earlier }));
  if (claim.contested) parts.unshift(t("domain.contested"));
  return parts.join(" · ");
}

/** Sources that actually vote: fewer than source_count when reviews overlap. */
export function independentSourceCount(claim: Pick<ClaimInference, "counted_studies" | "source_count">): number {
  return claim.counted_studies || claim.source_count;
}
