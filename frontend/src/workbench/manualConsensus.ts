import { currentLinks, currentComparisons, readingsFor, type ManualDraft } from './manual';
import { matchContext, resultKinds } from './manualMatching';

// Project one explicit endpoint pair. A branch describes the question, not a pooled effect.
export function manualConsensus(draft: ManualDraft) {
  const links = currentLinks(draft);
  const selected = links.find((r) => r.id === draft.selected);
  if (!selected) return;
  const rows = readingsFor(links, selected);
  if (rows.length < 2) return;
  const [first, ...others] = rows;
  const ids = new Set(rows.map((r) => r.id));
  const assessments = currentComparisons(draft).filter((n) => n.ids.every((id) => ids.has(id)));
  const kinds = [...resultKinds, 'other'] as const;
  const branches = kinds
    .map((kind) => {
      const readings = rows.filter((r) => (r.link.context?.kind ?? 'other') === kind);
      return { kind, readings };
    })
    .filter((b) => b.readings.length);
  const scope = others.every((r) => {
    const { missing, differences } = matchContext(first, r);
    return ![...missing, ...differences].some((k) => k === 'population' || k === 'comparator');
  })
    ? first.link.context
    : undefined;
  return {
    subject: first.link.subject,
    outcome: first.link.object,
    rows,
    assessments,
    branches,
    scope,
  };
}

export type ManualProjection = NonNullable<ReturnType<typeof manualConsensus>>;
export type BranchKind = ManualProjection['branches'][number]['kind'];
