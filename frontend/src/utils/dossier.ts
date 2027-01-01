import type { Dossier, Figures, Study } from "../api/workshop";
import type { SourceRead } from "../types/source";
import { toSlug } from "./dossierFile";

/** Changes that keep a dossier consistent, as the server requires. */

export function emptyFigures(): Figures {
  const group = () => ({ mean: null, spread: null, size: null });
  return {
    intervention: group(), comparator: group(), start: null,
    spread_kind: "unknown", high_means: "unknown", counted: "unknown", adjusted: null,
    measure: "", timepoint: "", document: "", location: "", note: "",
  };
}

export function addStudy(dossier: Dossier, study: Partial<Study> & { label: string }): Dossier {
  const base = toSlug(study.label) || "study";
  const taken = new Set(dossier.studies.map((other) => other.key));
  let key = base;
  for (let i = 2; taken.has(key); i += 1) key = `${base}-${i}`;
  return {
    ...dossier,
    studies: [...dossier.studies, {
      pmid: null, doi: null, registry: null, source_id: null, same_trial_as: null, reading: "none",
      planned: "", reported: "", decision: "pending", reason: "", figures: null, ...study, key,
    }],
  };
}

export function changeStudy(dossier: Dossier, key: string, change: Partial<Omit<Study, "key">>): Dossier {
  const studies = dossier.studies.map((study) => (study.key === key ? { ...study, ...change } : study));
  const included = new Set(studies.filter((study) => study.decision === "included").map((study) => study.key));
  return { ...dossier, studies, removed: dossier.removed.filter((removed) => included.has(removed)) };
}

export function deleteStudy(dossier: Dossier, key: string): Dossier {
  return {
    ...dossier,
    studies: dossier.studies
      .filter((study) => study.key !== key)
      .map((study) => (study.same_trial_as === key ? { ...study, same_trial_as: null } : study)),
    removed: dossier.removed.filter((removed) => removed !== key),
  };
}

/** Studies declared as one trial, even through a third one, share the same group name. */
function trials(studies: Study[]): Map<string, string> {
  const group = new Map(studies.map((study) => [study.key, study.key]));
  for (const study of studies) {
    if (!study.same_trial_as) continue;
    const [from, to] = [group.get(study.key), group.get(study.same_trial_as)];
    if (to) group.forEach((value, key) => { if (value === from) group.set(key, to); });
  }
  return group;
}

/** An identifier may be pasted as an address: the same publication must still be recognized. */
function normal(value: string | null): string | null {
  return value?.trim().toLowerCase()
    .replace(/^(https?:\/\/)?((dx\.)?doi\.org|(www\.)?pubmed\.ncbi\.nlm\.nih\.gov)\//, "")
    .replace(/^(doi|pmid)\s*:?\s*/, "").replace(/\/+$/, "") || null;
}

/**
 * Earlier study with the same PMID, DOI or registration, not yet declared as the same trial.
 * With `among`, only these studies are compared.
 */
export function possibleRepeats(dossier: Dossier, among?: Set<string>): Map<string, Study> {
  const found = new Map<string, Study>();
  const group = trials(dossier.studies);
  const studies = dossier.studies.filter((study) => !among || among.has(study.key));
  studies.forEach((study, index) => {
    const earlier = studies.slice(0, index).find((other) => group.get(other.key) !== group.get(study.key)
      && (["pmid", "doi", "registry"] as const).some((id) => normal(study[id]) && normal(study[id]) === normal(other[id])));
    if (earlier) found.set(study.key, earlier);
  });
  return found;
}

/** Boxes the calculation needs and that are still empty. The server alone decides what it can use. */
export function missingFigures(figures: Figures | null): number {
  const { intervention: a, comparator: b, spread_kind, high_means, counted } = figures ?? emptyFigures();
  return [a.mean, a.spread, a.size, b.mean, b.spread, b.size].filter((value) => value === null).length
    + [spread_kind, high_means, counted].filter((value) => value === "unknown").length;
}

function text(value: unknown): string | null {
  return typeof value === "string" || typeof value === "number" ? String(value).slice(0, 200) : null;
}

/** A publication that gathers other studies: its own trials may be in the dossier too. */
export function gathersStudies(study: Pick<Study, "study_design">): boolean {
  return ["meta_analysis", "systematic_review", "review"].includes(study.study_design ?? "");
}

/** Identity only: no figure is taken from the database. */
export function studyFromSource(source: SourceRead): Partial<Study> & { label: string } {
  const author = source.authors?.[0]?.trim().split(/\s+/).pop();
  return {
    label: (author ? [author, source.year].filter(Boolean).join(" ") : source.title).slice(0, 200),
    title: source.title.slice(0, 2000),
    study_design: text(source.source_metadata?.study_design),
    pmid: text(source.source_metadata?.pmid) ?? source.url.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/)?.[1] ?? null,
    doi: text(source.source_metadata?.doi),
    source_id: source.id,
  };
}
