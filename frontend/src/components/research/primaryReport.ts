import type { TrialExplanation } from '../../api/trialEvidence';
import { citationFor, type Plot, type PlotRow } from './contributions';

export function primaryCheck(a: Plot, left: PlotRow, b: Plot, right: PlotRow) {
  const sources = [
    { plot: a, row: left },
    { plot: b, row: right },
  ].sort((x, y) => x.plot.pmid.localeCompare(y.plot.pmid));
  if (a.pmid === b.pmid || !sources.every((s) => s.plot.rows.includes(s.row))) return;
  const x = citationFor(a, left),
    y = citationFor(b, right);
  const n = left.arms ?? left.table,
    m = right.arms ?? right.table;
  if (
    !x?.pmid ||
    !x.doi ||
    x.pmid !== y?.pmid ||
    x.doi.toLowerCase() !== y.doi?.toLowerCase() ||
    !n ||
    !m ||
    n[0] !== m[0] ||
    n[1] !== m[1]
  )
    return;
  return { pmid: x.pmid, doi: x.doi.toLowerCase(), sources, sizes: [n[0], n[1]] };
}

export type TrialSelection = NonNullable<ReturnType<typeof primaryCheck>>;

// The bibliography alone cannot identify a measured outcome. Require one
// contrast whose figure rows and group sizes match the selected plots.
export function bindTrial(selection: TrialSelection, result: TrialExplanation) {
  const { trial, checks } = result;
  if (trial.pmid !== selection.pmid || trial.doi.toLowerCase() !== selection.doi) return;
  const matches = Object.entries(trial.contrasts).filter(
    ([, c]) =>
      selection.sources.every((s) => s.plot.outcomeKey === trial.measures[c.measure].outcome) &&
      trial.arms[c.intervention].size === selection.sizes[0] &&
      trial.arms[c.comparator].size === selection.sizes[1] &&
      selection.sources.every(({ plot, row }) =>
        c.figures.some(
          (f) =>
            f.review === plot.pmid &&
            f.figure === plot.figure &&
            f.reference === row.ref &&
            f.link === (row.arms ? 'explicit' : 'candidate') &&
            f.smd === row.smd &&
            f.subgroup === (plot.timeframe ?? null),
        ),
      ),
  );
  if (matches.length !== 1) return;
  const [key, contrast] = matches[0];
  const measure = trial.measures[contrast.measure];
  const figures = contrast.figures.flatMap((f) => {
    const selected = selection.sources.find((s) => s.plot.pmid === f.review);
    return selected ? [{ ...f, url: selected.plot.url }] : [];
  });
  const audit = result.extraction;
  const extraction =
    audit?.measure === contrast.measure && audit.revision === trial.revision ? audit : undefined;
  return { trial, contrast, measure, figures, visits: checks[key], extraction };
}

export type TrialCheck = NonNullable<ReturnType<typeof bindTrial>>;
