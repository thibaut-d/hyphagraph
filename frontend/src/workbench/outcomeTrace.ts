import {
  evidenceFor,
  readingState,
  type Assertion,
  type EvidenceScope,
  type Question,
  type ReviewMap,
} from './model';
import { findingsForReport, groupFor, reportsFor } from './reportSets';

// The headline belongs to a specific set of findings. Never re-use it for a filtered subset.
export function outcomeTrace(q: Question, map: ReviewMap, focus: string, scope: EvidenceScope) {
  if (readingState(q, scope) !== 'ready') return null;
  const group = groupFor(map, focus);
  const included = group.findings.map((id) => evidenceFor(q, id));
  const outcomes = new Set(included.map((a) => a.estimate!.outcome));
  const otherWindow: Assertion[] = [];
  const otherOutcome: Assertion[] = [];
  for (const a of q.assertions) {
    if (group.findings.includes(a.id)) continue;
    const destination = outcomes.has(a.estimate!.outcome) ? otherWindow : otherOutcome;
    destination.push(a);
  }

  // Publication matches only. Count each PMID once, even if three analyses cite it.
  const mappings = included.map((a) => ({ id: a.id, reports: reportsFor(map, a.id) }));
  const unique = new Map(
    mappings.flatMap(({ reports }) => reports.map((r) => [r.pmid, r] as const)),
  );
  const shared = [...unique.values()]
    .map((report) => ({
      report,
      ids: findingsForReport(map, focus, report),
    }))
    .filter((item) => item.ids.length > 1);
  return {
    group,
    included,
    otherWindow,
    otherOutcome,
    shared,
    unmapped: mappings.filter((m) => !m.reports.length).map((m) => m.id),
  };
}
