import { describe, expect, it } from 'vitest';
import {
  comparisonFields,
  pairFor,
  mixedScales,
  researchQuestion,
  type Finding,
} from '../comparison';

function make(id: string, source: string, direction: string, kind = 'finding'): Finding {
  return {
    relation: {
      id,
      source_id: source,
      direction,
      roles: [],
      status: 'confirmed',
      created_at: '',
      updated_at: '',
    },
    source: {
      relation_id: id,
      source_id: source,
      source_title: source,
      source_kind: 'study',
      source_url: '',
      relation_kind: 'effect',
      relation_direction: direction,
      relation_confidence: 0.5,
      statement_kind: kind,
      evidence_weight: 1,
      contribution_percentage: 0,
    },
  };
}
const a = make('a', '1', 'supports'),
  sub = make('sub', '1', 'neutral'),
  b = make('b', '2', 'supports'),
  c = make('c', '3', 'neutral'),
  background = make('bg', '4', 'contradicts', 'background');
const rows = [background, a, sub, b, c];
describe('compare individual findings', () => {
  it('starts on findings in two papers and prefers a different direction without modifying counts', () => {
    expect(pairFor(rows, null, null)).toEqual([a, c]);
    expect(pairFor(rows, 'b', null)).toEqual([b, sub]);
    expect(pairFor([a, sub, b], null, null)).toEqual([a, b]);
    expect(pairFor(rows, 'a', 'b')).toEqual([a, b]);
  });
  it('never substitutes for an explicit stale, repeated or background selection', () => {
    for (const id of ['a', 'sub', 'missing', 'bg', ''])
      expect(pairFor(rows, 'a', id)).toBeUndefined();
    expect(pairFor(rows, 'missing', 'c')).toBeUndefined();
    expect(pairFor([a, sub, background], null, null)).toBeUndefined();
  });
  it('uses the specific observation, never shared controls or an unrelated role', () => {
    const members = [
      { entity_id: 'p', role_type: 'target', display_names: { fr: 'Douleur' } },
      { entity_id: 'c', role_type: 'control_group', display_names: { fr: 'Placebo' } },
    ];
    expect(comparisonFields(a, members, 'fr')).toMatchObject({
      population: undefined,
      comparator: undefined,
      outcome: undefined,
    });
    const row = make('r', 's', 'neutral');
    row.relation.roles = [
      { role_type: 'target', entity_id: 'p', id: '1', relation_revision_id: 'rev' },
    ];
    row.relation.scope = { population: 'Adults', comparator: 'Usual care', timeframe: 'Week 8' };
    expect(comparisonFields(row, members, 'fr')).toMatchObject({
      population: 'Adults',
      comparator: 'Usual care',
      outcome: 'Douleur',
      timeframe: 'Week 8',
    });
    row.relation.scope.outcome_measure = 'Pain score';
    expect(comparisonFields(row, members, 'fr').outcome).toBe('Pain score');
  });
  it('asks only about fields documented for both findings and distinguishes within-group results', () => {
    const left = make('l', '1', 'supports');
    const right = make('r', '2', 'neutral');
    const question = () => researchQuestion([left, right], []);
    left.relation.scope = { comparator: 'Sham', timeframe: 'Week 4' };
    expect(question()).toBe('research.askScope');
    right.relation.scope = { comparator: 'Sham', timeframe: 'Week 8' };
    expect(question()).toBe('research.ask.timeframe');
    right.relation.scope.comparator = 'Usual care';
    expect(question()).toBe('research.ask.comparator');
    right.source.within_group = true;
    expect(question()).toBe('research.askWithin');
  });
  it('flags only an explicitly reported MD / SMD mismatch', () => {
    expect(mixedScales('SMD = −1', 'MD −0.2')).toBe(true);
    expect(mixedScales('MD 1', 'MD 2')).toBe(false);
    expect(mixedScales('SMD 1', undefined)).toBe(false);
    expect(mixedScales('p=0.1', 'MD −0.2')).toBe(false);
  });
});
