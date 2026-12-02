import type { ClaimInference, ClaimParticipant } from "../types/inference";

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

function names(participants: ClaimParticipant[], roles: string[], language?: string): string {
  return participants
    .filter((p) => roles.includes(p.role_type))
    .map((p) => participantName(p, language))
    .join(", ");
}

function humanize(value: string): string {
  return value.replace(/[_-]+/g, " ");
}

/** "ssris treats pain — in fibromyalgia" (localised verb and connector). */
export function formatClaimStatement(claim: ClaimInference, t: Translate, language?: string): string {
  const subject = names(claim.participants, SUBJECT_ROLES, language);
  const object = names(claim.participants, OBJECT_ROLES, language);
  const condition = names(claim.participants, CONTEXT_ROLES, language);
  const verb = t(`claim.kind.${claim.kind}`, { defaultValue: humanize(claim.kind) });

  let statement: string;
  if (subject && object) {
    statement = `${subject} ${verb} ${object}`;
  } else {
    const others = claim.participants
      .filter((p) => !CONTEXT_ROLES.includes(p.role_type) || !object)
      .map((p) => participantName(p, language))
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
export function formatClaimComparators(claim: ClaimInference, t: Translate, language?: string): string | null {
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
