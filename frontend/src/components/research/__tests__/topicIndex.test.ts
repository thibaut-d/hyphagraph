import { describe, expect, it } from 'vitest';
import type { ClaimInference, InferenceRead } from '../../../types/inference';
import type { RelationRead } from '../../../types/relation';
import { filterClaims } from '../researchSelection';
import { graphSelection } from '../neighbours';
import { graphView, linkedFinding, topicGraph, visibleLead } from '../topicIndex';
import { topicQuery, topicReturn } from '../topicNavigation';

const member = (id: string, role_type: string) => ({
  entity_id: id,
  entity_slug: id,
  role_type,
});
const topic = member('t', 'agent');
const shared = member('condition', 'condition');
const pain = member('pain', 'target');
const sleep = member('sleep', 'target');
const claim = (id: string, ids: string[], participants = [topic, shared, pain]) =>
  ({
    claim_id: id,
    relation_ids: ids,
    participants,
    comparators: [member('other', 'control_group')],
    finding_count: ids.length,
    context_count: 0,
  }) as ClaimInference;
const row = (id: string, roles = [topic, shared, pain]) =>
  ({ id, source_id: 'paper-' + id, roles }) as unknown as RelationRead;
const a = claim('a', ['a1', 'a2']);
const b = { ...claim('b', ['b1'], [topic, shared, sleep]), contested: true };
const records = [row('a1'), row('a2'), row('b1', [topic, shared, sleep])];
function evidence(claims = [a, b], rows = records) {
  return {
    entity_id: 't',
    claim_inferences: claims,
    relations_by_kind: { effect: rows },
  } as unknown as InferenceRead;
}
const index = (claims: ClaimInference[], rows: RelationRead[], context = '') =>
  topicGraph(evidence(claims, rows), claims, context, new Set(['a2']));

describe('Research entry graph', () => {
  it('counts unique groups per role, retains disagreement and extraction warnings, and never sums overlapping branches', () => {
    const graph = index([a, b], records);
    expect(graph.outside).toBe(0);
    expect(graph.nodes.map((n) => [n.key, n.groups.length])).toEqual([
      ['condition:condition', 2],
      ['target:pain', 1],
      ['target:sleep', 1],
    ]);
    expect(graph.nodes[0]).toMatchObject({ disputed: true, conflict: true });
    expect(graph.nodes[1].groups[0].relation.id).toBe('a1');
    expect(graph.nodes[1].conflict).toBe(true);
    expect(index([a, b], records, 'condition').nodes.map((n) => n.key)).toEqual([
      'target:pain',
      'target:sleep',
    ]);
  });
  it('requires all steps on the same recorded relation, not pooled participants or a comparator', () => {
    const rows = [row('a1', [topic, shared]), row('a2', [topic, pain])];
    expect(index([a], rows, 'condition')).toMatchObject({ nodes: [], outside: 1 });
    expect(index([a], [row('a1', [topic, member('pain', 'control_group')])]).nodes).toEqual([]);
    expect(index([a], [row('a1', [shared, pain])]).nodes).toEqual([]);
    expect(index([a], [{ ...row('a1'), source_id: '' }]).nodes).toEqual([]);
  });
  it('retains the conflicting groups only when filtered and never proposes a link outside the filter', () => {
    const data = evidence();
    const only = filterClaims([a, b], 'condition', true);
    const graph = topicGraph(data, only, 'condition', new Set());
    expect(graph.nodes.map((n) => n.key)).toEqual(['target:sleep']);
    const first = graph.nodes[0].groups[0];
    const all = index([a, b], records).branches;
    expect(linkedFinding(graph.branches, first, 'condition')).toBeUndefined();
    expect(linkedFinding(all, first, 'condition')).toMatchObject({
      first: sleep,
      second: pain,
      relation: { id: 'a1' },
    });
    expect(linkedFinding(all, first, 'sleep')).toBeUndefined();
    expect(linkedFinding(all.slice(0, 2), all[0], 'condition')).toBeUndefined();
    expect(
      linkedFinding(all, { ...first, claim: { ...b, context_count: 1 } }, 'condition'),
    ).toBeUndefined();
  });
  it('finds a lead from the next visible group when the first mixes context and findings', () => {
    const mixed = { ...claim('mixed', ['m']), context_count: 1 };
    const { branches, nodes } = index([mixed, a, b], [row('m'), ...records]);
    const { groups, member } = nodes[0];
    expect(visibleLead(branches, groups.slice(0, 1), member, '')).toBeUndefined();
    expect(visibleLead(branches, groups.slice(0, 2), member, '')).toMatchObject({
      start: { claim: { claim_id: 'a' } },
      via: shared,
      first: pain,
      second: sleep,
      relation: { id: 'b1' },
    });
    expect(visibleLead(branches, groups, pain, 'condition')?.via).toEqual(shared);
    expect(visibleLead(branches, groups, pain, 'other')).toBeUndefined();
  });
  it('does not silently select another route when records are missing or ambiguous', () => {
    const c = claim('one', ['a1']);
    expect(index([c], []).outside).toBe(1);
    expect(index([c], [row('a1'), row('a1')]).outside).toBe(1);
    expect(index([c, claim('one', ['a2'])], records).outside).toBe(2);
    expect(index([c, claim('two', ['a1'])], records).outside).toBe(2);
    expect(index([], [])).toEqual({ nodes: [], outside: 0, branches: [] });
  });
  it('keeps the original node on drill-down and a concept detour but never forwards editorial parameters', () => {
    const params = new URLSearchParams(
      'topic=t&q=texte&context=condition&node=target%3Apain&nodeRole=target&groupPage=2',
    );
    const query = topicQuery('t', params);
    expect(graphView(params)).toBe(true);
    expect(topicReturn({ researchTopic: query + '&prepare=private' }, 't')).toBe('/?' + query);
    expect(graphSelection(params, 'a', 'a1', 'condition', 'b1').get('node')).toBe('target:pain');
    expect(graphView(new URLSearchParams('view=list'))).toBe(false);
    expect(graphView(new URLSearchParams('outcome=all'))).toBe(false);
    expect(graphView(new URLSearchParams('outcome=legacy'))).toBe(false);
  });
});
