import { describe, it, expect, vi } from 'vitest';
import type { TFunction } from 'i18next';
import { summaryText, synthesisLine } from '../summaryText';
import { getExplanation, type ExplanationRead } from '../../../api/explanations';
import type { ClaimInference, InferenceRead } from '../../../types/inference';
import { comparisonFields, type Finding } from '../comparison';
import type { GraphFieldEdit } from '../../../api/researchGraphs';
import {
  citationPins,
  directionSummary,
  firstUnseenDirection,
  parsePins,
  reference,
  resolveSelection,
} from '../workGraph';

vi.mock('../../../api/explanations', () => ({ getExplanation: vi.fn() }));

function make(id: string, direction: string, source = 'one', kind = 'finding') {
  return {
    relation: {
      id,
      source_id: source,
      direction,
      roles: [{ relation_revision_id: 'rev-' + id, role_type: 'target', entity_id: 'pain' }],
    },
    source: { source_id: source, relation_id: id, statement_kind: kind },
  } as Finding;
}
const a = make('a', 'supports'),
  b = make('b', 'neutral'),
  c = make('c', 'contradicts', 'two'),
  context = make('d', 'neutral', 'two', 'background');
const rows = [a, b, c, context];
const claim: ClaimInference = {
  claim_id: 'pain',
  kind: 'effect',
  participants: [{ entity_id: 'pain', role_type: 'target' }],
  comparator_category: 'unspecified',
  score: null,
  coverage: 0,
  confidence: 0,
  disagreement: 1,
  finding_count: 3,
  context_count: 1,
  source_count: 2,
  supporting_count: 1,
  contradicting_count: 1,
  neutral_count: 1,
  comparators: [],
  relation_ids: ['a', 'b', 'c', 'd'],
};
const reading = {
  entity_id: 't',
  claim_inferences: [claim],
  relations_by_kind: { effect: rows.map((r) => r.relation) },
} as InferenceRead;
const explanation = {
  entity_id: 't',
  claim,
  source_chain: rows.map((r) => r.source),
} as ExplanationRead;
const pin = (row: Finding) => reference('pain', row)!;

describe('working selection', () => {
  it('applies the amended field only to the pinned working result and keeps the original and omissions', async () => {
    const edit = {
      field: 'timeframe',
      value: 'Last visit per trial',
      original: 'After treatment',
      evidence: {
        pin: pin(a),
        entity_id: 't',
        source_revision: 'edition',
        title: 'Report',
        original: 'Finding',
        passage: null,
      },
      support: { label: 'Table 1' },
      reviewer_id: 'peer',
      review_id: 'review',
      author_id: 'author',
      opinion_token: 'opinion',
      based_on: 1,
      previous_source: 'old',
      created_at: '2026-01-01',
      reason: 'Different origins',
    } satisfies GraphFieldEdit;
    vi.mocked(getExplanation).mockResolvedValueOnce(explanation);
    const amended = await resolveSelection(reading, [pin(a)], [edit]);
    expect(comparisonFields(amended.rows[0], []).timeframe).toBe(edit.value);
    expect(amended.groups[0].omitted).toEqual([b, c]);
    expect(comparisonFields(a, []).timeframe).toBeUndefined();
    expect(amended.rows[0].relation).toEqual(a.relation);
    vi.mocked(getExplanation).mockResolvedValueOnce(explanation);
    await expect(
      resolveSelection(
        reading,
        [pin(a)],
        [{ ...edit, evidence: { ...edit.evidence, pin: { ...pin(a), revision: 'wrong' } } }],
      ),
    ).rejects.toThrow();
  });
  it('serializes only stable IDs and rejects invalid or duplicate records', () => {
    const saved = pin(a);
    expect(saved).toEqual({ relation: 'a', source: 'one', revision: 'rev-a', claim: 'pain' });
    expect(parsePins(JSON.stringify([saved]))).toEqual([saved]);
    expect(parsePins(null)).toEqual([]);
    for (const raw of ['{', '[{}]', JSON.stringify([saved, saved])])
      expect(() => parsePins(raw)).toThrow();
  });
  it('requires an attributable finding with one unambiguous revision', () => {
    expect(reference('pain', context)).toBeUndefined();
    expect(reference('pain', { ...a, source: c.source })).toBeUndefined();
    const different = make('a', 'supports');
    different.relation.roles.push(...b.relation.roles);
    expect(reference('pain', different)).toBeUndefined();
  });
  it('counts a repeated source once and distinguishes missing contrary findings from neutral findings', async () => {
    vi.mocked(getExplanation).mockClear().mockResolvedValueOnce(explanation);
    const result = await resolveSelection(reading, [pin(b), pin(a)]);
    expect(getExplanation).toHaveBeenCalledTimes(1);
    expect(result.sourceCount).toBe(1);
    expect(result.rows).toEqual([b, a]);
    expect(result.groups[0].omitted).toEqual([c]);
    expect(directionSummary(result.rows)).toBe('workGraph.mixed');
    expect(directionSummary([a, c])).toBe('workGraph.opposed');
    expect(directionSummary([a])).toBeUndefined();
    expect(firstUnseenDirection([a], [b, c])).toBe(c);
    expect(firstUnseenDirection([a, b], [a])).toBeUndefined();
  });
  it('isolates changed revisions, changed publications, missing questions and stale IDs', async () => {
    vi.mocked(getExplanation).mockResolvedValueOnce(explanation);
    const stale = [
      { ...pin(a), revision: 'old' },
      { ...pin(b), source: 'foreign' },
      { ...pin(c), relation: 'gone', claim: 'gone' },
    ];
    const result = await resolveSelection(reading, [...stale, pin(c)]);
    expect(result.stale).toEqual(stale);
    expect(result.rows).toEqual([c]);
    expect(result.sourceCount).toBe(1);
  });
  it('keeps the audit trail separate and never exports a missing or unselected finding', async () => {
    vi.mocked(getExplanation).mockResolvedValueOnce(explanation);
    const selection = await resolveSelection(reading, [pin(a), pin(b)]);
    const render = (data: typeof selection) =>
      summaryText(data, 't', 'https://example.org', 'en', ((key: string) => key) as TFunction);
    const text = render(selection);
    expect(text).toContain('workGraph.mixed');
    expect(text).toContain('workGraph.unseen.contradicts');
    expect(text.indexOf('[2]')).toBeLessThan(text.indexOf('workGraph.references'));
    expect(text).toContain('https://example.org/relations/b');
    expect(text).toContain('rev-a');
    expect(text).not.toContain('rev-c');
    expect(() => render({ ...selection, stale: [pin(c)] })).toThrow('Unresolved selection');
  });
  it('numbers findings in synthesis order across interleaved claims', () => {
    const groups = [
      { claim, rows: [a, c], omitted: [b] },
      { claim: { ...claim, claim_id: 'sleep' }, rows: [b], omitted: [] },
    ];
    expect(citationPins(groups)).toEqual([pin(a), pin(c), { ...pin(b), claim: 'sleep' }]);
  });
  it('keeps the extraction visible without treating its conflict as an opposing paper', () => {
    const conflict = make('d', 'contradicts', 'three');
    conflict.relation.passage = {
      assessment: 'conflict',
      relation_revision_id: 'rev-d',
      url: 'https://example.org/#results',
      block: 'results',
      note: { en: 'Check the subgroup', fr: 'Vérifiez le sous-groupe' },
    } as typeof conflict.relation.passage;
    const t = ((key: string) => key) as TFunction;
    expect(directionSummary([a, conflict])).toBeUndefined();
    expect(directionSummary([a, conflict, b])).toBe('workGraph.mixed');
    expect(directionSummary([a, conflict, c])).toBe('workGraph.opposed');
    expect(synthesisLine(conflict, 'fr-FR', t)).toBe('Vérifiez le sous-groupe');
    conflict.relation.roles[0].relation_revision_id = 'new';
    expect(synthesisLine(conflict, 'fr', t)).toContain('personalSynthesis.extracted');
    expect(synthesisLine(conflict, 'fr', t)).not.toContain('sous-groupe');
  });
  it('does not silently invent a reference or mask a request failure', async () => {
    vi.mocked(getExplanation)
      .mockResolvedValueOnce({ ...explanation, source_chain: [] })
      .mockRejectedValueOnce(new Error('offline'));
    expect((await resolveSelection(reading, [pin(a)])).stale).toEqual([pin(a)]);
    await expect(resolveSelection(reading, [pin(a)])).rejects.toThrow('offline');
  });
});
