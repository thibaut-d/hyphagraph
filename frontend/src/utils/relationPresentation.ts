import type { RelationRead } from "../types/relation";
import { formatClaimStatement, formatQualifier, participantName } from "./claimPresentation";
import { isComparator } from "./relationContext";

type Translate = (key: string, options?: Record<string, unknown>) => string;

export const SCOPE_FILTER_SUGGESTIONS = [
  { key: "population", example: "Adults" },
  { key: "condition", example: "Migraine" },
  { key: "dosage", example: "Low dose" },
  { key: "tissue", example: "Liver" },
  { key: "timeframe", example: "12 weeks" },
];

function humanizeToken(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (char) => char.toUpperCase());
}

export function normalizeRelationDirection(direction?: string | null): "supports" | "contradicts" | "neutral" {
  if (direction === "supports" || direction === "positive") {
    return "supports";
  }
  if (direction === "contradicts" || direction === "negative") {
    return "contradicts";
  }
  return "neutral";
}

/** The direction in the reader's language; values kept from older imports included. */
export function formatDirectionLabel(direction: string | null | undefined, t: Translate): string {
  const value = ({ positive: "supports", negative: "contradicts" } as Record<string, string>)[direction ?? ""]
    ?? (direction || "neutral");
  return t(`extraction_preview.relation.findingPolarity.${value}`, { defaultValue: humanizeToken(value) });
}

export function formatRelationKind(kind: string, t: Translate): string {
  if (kind === "other") return t("sources.other_relation_kind", { defaultValue: "Statement" });
  return t(`extraction_preview.relation.relationType.${kind}`, { defaultValue: kind });
}

export function formatRoleLabel(roleType: string, t: Translate): string {
  return t(`sources.role_labels.${roleType}`, { defaultValue: humanizeToken(roleType) });
}

/** The relation in words. Comparators belong to its context, not to the statement. */
export function formatRelationStatement(
  relation: Pick<RelationRead, "kind" | "roles">,
  t: Translate,
  language: string,
  fallbackKind = "other",
): string {
  const participants = relation.roles.filter((role) => !isComparator(role));
  const kind = relation.kind || fallbackKind;
  return participants.length > 0
    ? formatClaimStatement({ kind, participants, qualifiers: [] }, t, language)
    : formatRelationKind(kind, t);
}

/** What the statement leaves out: comparator, population and other recorded roles, then scope and note. */
export function formatRelationContext(
  relation: Pick<RelationRead, "kind" | "roles" | "scope" | "notes">,
  t: Translate,
  language: string,
): string[] {
  const statement = formatRelationStatement(relation, t, language);
  const parts = relation.roles
    .map((role) => ({ role, name: participantName(role, language) }))
    .filter(({ role, name }) => isComparator(role) || !statement.includes(name))
    .map(({ role, name }) => `${formatRoleLabel(role.role_type, t)}: ${name}`);

  if (relation.scope && Object.keys(relation.scope).length > 0) {
    const scopeSummary = Object.entries(relation.scope)
      .slice(0, 2)
      .map(([key, value]) => formatScopeFilterLabel(key, String(value), t))
      .join(" • ");
    parts.push(scopeSummary);
  }

  if (relation.notes) {
    const notesValue =
      typeof relation.notes === "string"
        ? relation.notes
        : Object.values(relation.notes)
            .filter((value): value is string => Boolean(value))
            .join(" ");
    const compactNotes = notesValue.trim();
    if (compactNotes) {
      parts.push(compactNotes.length > 120 ? `${compactNotes.slice(0, 117)}...` : compactNotes);
    }
  }

  return parts;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** "subgroup.agent.dosage" reads as "Dose": the last part names the detail. */
export function formatScopeFilterLabel(key: string, value: string, t: Translate): string {
  return capitalize(formatQualifier({ key: key.split(".").pop() || key, value }, t));
}

export function formatScopeFilterOptionLabel(key: string, t: Translate): string {
  return capitalize(t(`claim.qualifier.${key}`, { defaultValue: humanizeToken(key) }));
}
