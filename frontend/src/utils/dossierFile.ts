import i18n from "../i18n";
import type { Dossier, MetaResult } from "../api/workshop";

const FORMAT = "algiagraph-dossier";
const VERSION = 1;
/** The server refuses larger dossiers too. */
export const MAX_FILE_BYTES = 10_000_000;

export function emptyDossier(): Dossier {
  return {
    format: FORMAT, version: VERSION, kind: "meta_analysis", name: "",
    question: { text: "", population: "", intervention: "", comparator: "", outcome: "", timepoint: "" },
    searches: [], studies: [], removed: [], method: "hedges-dl-hk-1",
  };
}

export type FileProblem = "not_json" | "not_a_dossier" | "newer_version";

/** Recognises a dossier. The server checks its content. */
export function parseDossier(text: string): { dossier: Dossier } | { problem: FileProblem } {
  let value: Partial<Record<keyof Dossier, unknown>> | null;
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return { problem: "not_json" };
  }
  if (typeof value !== "object" || value?.format !== FORMAT || typeof value.version !== "number") {
    return { problem: "not_a_dossier" };
  }
  if (value.version > VERSION) return { problem: "newer_version" };
  if (!value.question || ![value.studies, value.searches, value.removed].every(Array.isArray)) {
    return { problem: "not_a_dossier" };
  }
  return { dossier: value as Dossier };
}

export function toSlug(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

export function dossierFilename(name: string, day: string, extension: "json" | "csv"): string {
  return `${toSlug(name) || "meta-analysis"}-${day}.${extension}`;
}

type Cell = string | number | boolean | null | undefined;

/** Everything needed to redo the calculation elsewhere, one line per study. */
export function resultCsv(dossier: Dossier, result: MetaResult, language: "fr" | "en"): string {
  const t = i18n.getFixedT(language);
  const head = (name: string) => t(`metaAnalysis.csv.${name}`);
  const separator = language === "fr" ? ";" : ",";
  const cell = (value: Cell) => {
    if (value === null || value === undefined) return "";
    if (typeof value === "number") return language === "fr" ? String(value).replace(".", ",") : String(value);
    if (typeof value === "boolean") return t(`metaAnalysis.${value ? "yes" : "no"}`);
    // A spreadsheet runs a text that starts like a formula.
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /["\r\n;,]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const line = (...cells: Cell[]) => cells.map(cell).join(separator);

  const effects = new Map(result.effects.map((effect) => [effect.key, effect]));
  const leftOut = new Map(result.left_out.map((row) => [row.key, row.reason]));
  const labels = new Map(dossier.studies.map((study) => [study.key, study.label]));
  const columns: [string, (study: Dossier["studies"][number]) => Cell][] = [
    ["study", (s) => s.label], ["pmid", (s) => s.pmid], ["doi", (s) => s.doi], ["registry", (s) => s.registry],
    ["same_trial_as", (s) => s.same_trial_as && labels.get(s.same_trial_as)],
    ["reading", (s) => t(`metaAnalysis.reading.${s.reading}`)],
    ["planned", (s) => s.planned], ["reported", (s) => s.reported],
    ["decision", (s) => t(`metaAnalysis.decision.${s.decision}`)], ["reason", (s) => s.reason],
    ["measure", (s) => s.figures?.measure], ["timepoint", (s) => s.figures?.timepoint],
    ["mean_a", (s) => s.figures?.intervention.mean], ["spread_a", (s) => s.figures?.intervention.spread],
    ["size_a", (s) => s.figures?.intervention.size],
    ["mean_b", (s) => s.figures?.comparator.mean], ["spread_b", (s) => s.figures?.comparator.spread],
    ["size_b", (s) => s.figures?.comparator.size],
    ["spread_kind", (s) => s.figures && t(`metaAnalysis.spread_kind.${s.figures.spread_kind}`)],
    ["high_means", (s) => s.figures && t(`metaAnalysis.high_means.${s.figures.high_means}`)],
    ["counted", (s) => s.figures && t(`metaAnalysis.counted.${s.figures.counted}`)],
    ["adjusted", (s) => s.figures?.adjusted],
    ["start_mean_a", (s) => s.figures?.start?.[0].mean], ["start_sd_a", (s) => s.figures?.start?.[0].sd],
    ["start_mean_b", (s) => s.figures?.start?.[1].mean], ["start_sd_b", (s) => s.figures?.start?.[1].sd],
    ["document", (s) => s.figures?.document], ["location", (s) => s.figures?.location], ["note", (s) => s.figures?.note],
    ["effect", (s) => effects.get(s.key)?.value], ["low", (s) => effects.get(s.key)?.low],
    ["high", (s) => effects.get(s.key)?.high], ["weight", (s) => effects.get(s.key)?.weight],
    ["start_gap", (s) => effects.get(s.key)?.start_gap],
    ["left_out", (s) => leftOut.has(s.key) ? t(`metaAnalysis.left_out.${leftOut.get(s.key)}`) : null],
  ];
  const { combined } = result;
  const lines = [
    line(...columns.map(([name]) => head(name))),
    ...dossier.studies.map((study) => line(...columns.map(([, read]) => read(study)))),
    "",
    line(head("name"), dossier.name),
    ...Object.entries(dossier.question).map(([field, value]) => line(t(`metaAnalysis.question.${field}`), value)),
    line(head("method"), result.method),
    ...(combined
      ? (["studies", "people", "value", "low", "high", "cautious_low", "cautious_high", "i2", "tau2", "q"] as const)
        .map((field) => line(t(`metaAnalysis.combined.${field}`), combined[field]))
      : [line(head("no_result"), t(`metaAnalysis.refusal.${result.refusal}`, {
        names: result.repeated.map((key) => labels.get(key) ?? key).join(", "),
      }))]),
    "",
    line(...(["database", "query", "day", "results"] as const).map((field) => t(`metaAnalysis.search.${field}`))),
    ...dossier.searches.map((search) => line(search.database, search.query, search.day, search.results)),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
