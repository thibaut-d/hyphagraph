import { describe, expect, it } from 'vitest';
import type { ClaimInference, InferenceRead } from '../../../types/inference';
import type { RelationRead } from '../../../types/relation';
import { graphSelection, neighbours } from '../neighbours';
import { filterClaims } from '../researchSelection';

const relation = (id: string, ...ids: string[]) =>
  ({
    id,
    source_id: 'paper',
    roles: ids.map((entity_id) => ({ entity_id, role_type: 'target' })),
  }) as RelationRead;
const group = (id: string, ...ids: string[]) =>
  ({
    claim_id: id,
    relation_ids: ids,
    participants: [{ entity_slug: 'topic', entity_id: 'shared', role_type: 'agent' }],
  }) as ClaimInference;
const root = relation('a', 'shared', 'pain');
const copy = relation('b', 'pain', 'shared');
const other = { ...relation('c', 'shared', 'sleep'), source_id: 'elsewhere' };
const unrelated = relation('d', 'not-shared', 'pain');
const claims = [group('one', 'a', 'b'), group('two', 'c', 'd')];
const reading = {
  relations_by_kind: { effect: [root, copy, other, unrelated] },
} as unknown as InferenceRead;

describe('real relation neighbourhood', () => {
  it('uses the exact shared role ID in both relations irrespective of publication or pooled membership', () => {
    const options = neighbours(reading, claims, root, 'shared');
    expect(options.map((x) => x.relation.id)).toEqual(['c', 'b']);
    expect(options[0].relation.roles).toEqual(other.roles);
    expect(neighbours(reading, claims, root, 'sleep')).toEqual([]);
    expect(neighbours(reading, claims, root, '')).toEqual([]);
    expect(neighbours(reading, claims, other, 'shared').map((x) => x.relation.id)).toContain(
      root.id,
    );
  });
  it('respects the filtered claim set, including the disagreement filter', () => {
    const matches = filterClaims([claims[0], { ...claims[1], contested: true }], 'topic', true);
    expect(neighbours(reading, matches, root, 'shared').map((x) => x.relation.id)).toEqual(['c']);
    expect(neighbours(reading, [], root, 'shared')).toEqual([]);
  });
  it('does not resolve duplicate or missing IDs or a relation claimed twice', () => {
    const ambiguous = {
      ...reading,
      relations_by_kind: { ...reading.relations_by_kind, other: [other] },
    };
    expect(
      neighbours(ambiguous, [...claims, group('three', 'b', 'missing')], root, 'shared'),
    ).toEqual([]);
  });
  it('retains the original context and exact pair across focus changes and collapse', () => {
    const context = new URLSearchParams(
      'topic=t&context=ctx&opposed=1&layer=compare&panel=results&against=z',
    );
    const start = graphSelection(context, 'one', 'a', 'shared', 'c');
    const reverse = graphSelection(start, 'two', 'c', 'shared', 'a');
    expect(reverse.toString()).toBe(
      'topic=t&context=ctx&opposed=1&claim=two&relation=c&via=shared&branch=a',
    );
    expect(graphSelection(reverse, 'one', 'a', 'shared', 'c')).toEqual(start);
    expect(graphSelection(start, 'one', 'a').toString()).toBe(
      'topic=t&context=ctx&opposed=1&claim=one&relation=a',
    );
    expect(context.get('panel')).toBe('results');
  });
});
