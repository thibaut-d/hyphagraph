import { describe, expect, it } from 'vitest';
import type { ClaimInference, InferenceRead } from '../../../types/inference';
import type { ExplanationRead } from '../../../api/explanations';
import { bindEvidence, filterClaims } from '../researchSelection';

const claim = {
  claim_id: 'group',
  participants: [{ role_type: 'condition', entity_slug: 'condition-a', entity_id: 'a' }],
  comparators: [{ role_type: 'control_group', entity_slug: 'condition-b', entity_id: 'b' }],
  supporting_count: 2,
  contradicting_count: 0,
  neutral_count: 2,
  relation_ids: ['one', 'two'],
} as ClaimInference;
const reading = {
  entity_id: 'a',
  relations_by_kind: {
    effect: [
      { id: 'one', source_id: 'doc', roles: [] },
      { id: 'two', source_id: 'doc', roles: [] },
      { id: 'other', source_id: 'doc', roles: [] },
    ],
  },
} as unknown as InferenceRead;
const explanation = {
  entity_id: 'a',
  claim,
  source_chain: [
    { relation_id: 'two', source_id: 'doc' },
    { relation_id: 'one', source_id: 'doc' },
  ],
} as unknown as ExplanationRead;

describe('Research reading', () => {
  it('uses the exact shared participant, never a comparator or substring', () => {
    expect(filterClaims([claim], 'condition-a', false)).toEqual([claim]);
    expect(filterClaims([claim], 'condition', false)).toEqual([]);
    expect(filterClaims([claim], 'condition-b', false)).toEqual([]);
  });
  it('preserves opposition in the evidence and the review metadata', () => {
    const opposed = { ...claim, contradicting_count: 1 },
      split = { ...claim, reviews_disagreeing: 1 };
    expect(filterClaims([claim, opposed, split], '', true)).toEqual([opposed, split]);
  });
  it('binds by relation ID, retaining multiple results for the same publication', () => {
    const rows = bindEvidence(reading, claim, explanation);
    expect(rows?.map(({ relation, source }) => [relation.id, source.relation_id])).toEqual([
      ['one', 'one'],
      ['two', 'two'],
    ]);
  });
  it('refuses ambiguous hyperrelations even when their source IDs match', () => {
    const duplicate = reading.relations_by_kind.effect[0];
    const relations_by_kind = { ...reading.relations_by_kind, extra: [duplicate] };
    expect(bindEvidence({ ...reading, relations_by_kind }, claim, explanation)).toBeNull();
  });
  it('rejects foreign, incomplete, duplicate or stale chains', () => {
    const [two, one] = explanation.source_chain;
    for (const patch of [
      { entity_id: 'x' },
      { claim: { ...claim, claim_id: 'x' } },
      { source_chain: [two] },
      { source_chain: [one, one] },
      { source_chain: [two, { ...one, source_id: 'x' }] },
      { source_chain: [two, { ...one, relation_id: 'other' }] },
    ]) {
      expect(bindEvidence(reading, claim, { ...explanation, ...patch })).toBeNull();
    }
  });
});
