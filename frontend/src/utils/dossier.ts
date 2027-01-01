import type { Dossier, Figures, Study } from "../api/workshop";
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

/** Earlier study with the same PMID, DOI or registration, not yet declared as the same trial. */
export function possibleRepeats(dossier: Dossier): Map<string, Study> {
  const found = new Map<string, Study>();
  const group = trials(dossier.studies);
  const normal = (value: string | null) => value?.trim().toLowerCase() || null;
  dossier.studies.forEach((study, index) => {
    const earlier = dossier.studies.slice(0, index).find((other) =>
      (["pmid", "doi", "registry"] as const).some((id) => normal(study[id]) && normal(study[id]) === normal(other[id])));
    if (earlier && group.get(earlier.key) !== group.get(study.key)) found.set(study.key, earlier);
  });
  return found;
}
