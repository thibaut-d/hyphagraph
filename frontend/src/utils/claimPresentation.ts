import type { ClaimInference, ClaimParticipant } from "../types/inference";

type Translate = (key: string, options?: Record<string, unknown>) => string;

const SUBJECT_ROLES = ["agent", "biomarker", "measured_by"];
const OBJECT_ROLES = ["target", "outcome"];
const CONTEXT_ROLES = ["condition"];

function names(participants: ClaimParticipant[], roles: string[]): string {
  return participants
    .filter((p) => roles.includes(p.role_type))
    .map((p) => p.entity_slug || p.entity_id)
    .join(", ");
}

function humanize(value: string): string {
  return value.replace(/[_-]+/g, " ");
}

/** "ssris treats pain — in fibromyalgia" (localised verb and connector). */
export function formatClaimStatement(claim: ClaimInference, t: Translate): string {
  const subject = names(claim.participants, SUBJECT_ROLES);
  const object = names(claim.participants, OBJECT_ROLES);
  const condition = names(claim.participants, CONTEXT_ROLES);
  const verb = t(`claim.kind.${claim.kind}`, { defaultValue: humanize(claim.kind) });

  let statement: string;
  if (subject && object) {
    statement = `${subject} ${verb} ${object}`;
  } else {
    const others = claim.participants
      .filter((p) => !CONTEXT_ROLES.includes(p.role_type) || !object)
      .map((p) => p.entity_slug || p.entity_id)
      .join(", ");
    statement = `${verb}: ${others}`;
  }

  if (condition && !statement.includes(condition)) {
    statement += ` — ${t("claim.in_condition", { defaultValue: "in {{condition}}", condition })}`;
  }
  return statement;
}

/** Comparators as a short phrase ("vs placebo, exercise"), or null. */
export function formatClaimComparators(claim: ClaimInference, t: Translate): string | null {
  if (!claim.comparators.length) {
    return null;
  }
  return t("claim.versus", {
    defaultValue: "vs {{comparators}}",
    comparators: claim.comparators.map((c) => c.entity_slug || c.entity_id).join(", "),
  });
}

export function claimPath(entityRef: string, claimId: string): string {
  return `/entities/${entityRef}/claims/${claimId}`;
}
