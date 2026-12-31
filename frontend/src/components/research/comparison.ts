import type { ClaimParticipant } from '../../types/inference';
import { participantName } from '../../utils/claimPresentation';
import { recordedText } from './readingTrail';
import type { bindEvidence } from './researchSelection';

import type { GraphFieldEdit } from '../../api/researchGraphs';
export type Finding = NonNullable<ReturnType<typeof bindEvidence>>[number] & {
  fieldEdit?: GraphFieldEdit;
};

export function findings(rows: Finding[]) {
  return rows.filter(({ source }) => source.statement_kind === 'finding');
}

// Offer a contrast, never an editorial ranking. Stable order within each tier.
// Explicit links must resolve exactly, including after a corpus refresh.
export function pairFor(rows: Finding[], left: string | null, right: string | null) {
  const available = findings(rows);
  const a = left === null ? available[0] : available.find((r) => r.relation.id === left);
  if (!a) return;
  const others = available.filter((r) => r.source.source_id !== a.source.source_id);
  const b =
    right === null
      ? (others.find(
          (r) =>
            r.relation.direction &&
            a.relation.direction &&
            r.relation.direction !== a.relation.direction,
        ) ?? others[0])
      : others.find((r) => r.relation.id === right);
  if (!b) return;
  return [a, b] as const;
}

export function comparisonFields(row: Finding, members: ClaimParticipant[], language?: string) {
  const { relation, source } = row;
  const { evidence_context: context } = relation;
  const scope = row.fieldEdit
    ? { ...relation.scope, [row.fieldEdit.field]: row.fieldEdit.value }
    : relation.scope;
  function names(...keys: string[]) {
    const labels = relation.roles
      .filter((r) => keys.includes(r.role_type))
      .map((r) => {
        const match = members.find((m) => m.entity_id === r.entity_id);
        return match ? participantName(match, language) : r.entity_slug?.replace(/[_-]/g, ' ');
      });
    return labels.filter(Boolean).join(', ') || undefined;
  }
  const population = names('population');
  return {
    population:
      recordedText(scope?.population) ??
      (population ? [population, names('condition')].filter(Boolean).join(' · ') : undefined),
    comparator: recordedText(scope?.comparator) ?? names('control_group'),
    within: source.within_group === true,
    outcome: recordedText(scope?.outcome_measure) ?? names('outcome', 'target'),
    timeframe: recordedText(scope?.timeframe),
    analysis: recordedText(scope?.['subgroup.analysis']),
    statistic: recordedText(context?.statistical_support),
    sample:
      recordedText(context?.sample_size_text) ??
      (typeof context?.sample_size === 'number' && context.sample_size > 0
        ? String(context.sample_size)
        : undefined),
  };
}

// Point to a field in the proposed pair. Different labels are not evidence of a cause.
export function researchQuestion(
  pair: readonly [Finding, Finding],
  members: ClaimParticipant[],
  language?: string,
) {
  const [a, b] = pair.map((row) => comparisonFields(row, members, language));
  if (a.within || b.within) return 'research.askWithin';
  for (const key of ['comparator', 'outcome', 'population', 'timeframe'] as const) {
    if (a[key] && b[key] && a[key] !== b[key]) return 'research.ask.' + key;
  }
  return 'research.askScope';
}

// A pooled standardised effect and a raw mean difference have different units.
export function mixedScales(left?: string, right?: string) {
  const metric = (s?: string) =>
    s
      ?.trim()
      .match(/^(SMD|MD)\b/i)?.[1]
      .toUpperCase();
  const a = metric(left),
    b = metric(right);
  return Boolean(a && b && a !== b);
}
