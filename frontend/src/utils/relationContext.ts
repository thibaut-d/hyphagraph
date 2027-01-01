import type { RelationRead, RoleRead } from "../types/relation";
import { formatQualifier, participantName } from "./claimPresentation";

type Translate = (key: string, options?: Record<string, unknown>) => string;

const COMPARATOR_ROLES = ["control_group", "comparator", "comparison_group"];

const ROWS = ["analysis", "dosage", "comparator", "outcome_measure", "population", "timeframe"] as const;
type Row = (typeof ROWS)[number];

const SCOPE_ROWS: Record<string, Row> = {
  dosage: "dosage",
  dose: "dosage",
  comparator: "comparator",
  outcome_measure: "outcome_measure",
  population: "population",
  timeframe: "timeframe",
};

// Last part of a "subgroup.<participant>.<detail>" key that belongs to a named row.
const DETAIL_ROWS: Record<string, Row> = {
  dosage: "dosage",
  dose: "dosage",
  daily_dose: "dosage",
  comparator: "comparator",
  control: "comparator",
  control_type: "comparator",
  population: "population",
  timeframe: "timeframe",
  timepoint: "timeframe",
  follow_up: "timeframe",
};
const COMPARATOR_DETAILS = ["type", "node", "arm", "name"];

export function isComparator(role: Pick<RoleRead, "role_type">) {
  return COMPARATOR_ROLES.includes(role.role_type);
}

/** Lower-case words, each followed by a space so that only whole words match. */
function words(value: string) {
  return value.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((word) => `${word} `).join("");
}

function rowOf(participant: string, detail: string): Row {
  if (participant === "timeframe") return "timeframe";
  if (participant === "comparator" && COMPARATOR_DETAILS.includes(detail)) return "comparator";
  return DETAIL_ROWS[detail] ?? "analysis";
}

/**
 * What tells two readings of the same statement apart, one line per heading.
 * A detail already written under its heading is not repeated; any other is kept.
 */
export function relationContext(relation: RelationRead, t: Translate, language: string) {
  const rows = new Map<Row, string[]>(ROWS.map((row) => [row, []]));
  const add = (row: Row, value: string) => {
    const values = rows.get(row)!;
    const same = (written: string) => row === "comparator"
      // "placebo" adds nothing to "Placebo (saline at matched sites)".
      ? words(written).startsWith(words(value))
      : written.toLowerCase() === value.toLowerCase();
    if (!values.some(same)) values.push(value);
  };

  const scope = Object.entries(relation.scope ?? {})
    .filter(([, value]) => typeof value === "string" || typeof value === "number")
    .map(([key, value]) => [key, String(value).trim()] as const)
    .filter(([, value]) => value !== "");

  for (const [key, value] of scope) {
    if (key in SCOPE_ROWS) add(SCOPE_ROWS[key], value);
  }
  if (!rows.get("comparator")!.length) {
    relation.roles.filter(isComparator).forEach((role) => add("comparator", participantName(role, language)));
  }
  for (const [key, value] of scope) {
    if (!key.startsWith("subgroup.")) continue;
    const parts = key.split(".").slice(1);
    const detail = parts[parts.length - 1];
    const row = rowOf(parts[0], detail);
    // "local genetic correlation" adds nothing to "Local genetic correlation (rho), LAVA".
    if (row === "analysis" && rows.get("outcome_measure")!.some((measure) => ` ${words(measure)}`.includes(` ${words(value)}`))) continue;
    // "subgroup.analysis" is already a sentence; other details need their name.
    add(row, row !== "analysis" || detail === "analysis" ? value : formatQualifier({ key: detail, value }, t));
  }

  return ROWS.flatMap((row) => {
    const values = rows.get(row)!;
    return values.length ? [{ row, value: values.join(" ; ") }] : [];
  });
}
