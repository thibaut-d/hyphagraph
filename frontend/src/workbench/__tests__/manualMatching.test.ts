import { describe, it, expect } from 'vitest';
import {
  anotherSource,
  beginLink,
  compareReadings,
  comparisonQueue,
  draftFile,
  recordComparison,
  recordIssue,
  recordLink,
  startDraft,
  type ManualDraft,
} from '../manual';
import type { StudyContext } from '../manualMatching';

const at = '2026-12-18T10:00:00Z';
const baseline: StudyContext = {
  population: 'Group A',
  comparator: 'Control',
  kind: 'effect',
  time: 'Week 1',
  unit: 'cm',
  direction: 'lower',
};
const source = {
  origin: 'author' as const,
  reference: 'Publication',
  locator: 'Table 1',
  excerpt: 'Primary outcome',
  url: '',
};
const first = recordLink(
  {
    ...startDraft(),
    step: 'relation',
    question: 'Test?',
    passage: source,
    link: {
      subject: 'A',
      object: 'B',
      predicate: 'lower',
      condition: '',
      exception: '',
      context: baseline,
    },
  },
  at,
);
function add(d: ManualDraft, context?: StudyContext, reuse = true) {
  const next = reuse ? anotherSource(d, 1) : beginLink(d);
  return recordLink(
    {
      ...next,
      step: 'relation',
      passage: { ...source, reference: 'Publication ' + (d.revisions.length + 1) },
      link: { ...first.link, context },
    },
    at,
  );
}

describe('Manual comparison suggestions', () => {
  it('generates candidates only for shared endpoints, with no automatic decision', () => {
    const d = add(
      add(first, { ...baseline, direction: 'uncertain', time: 'Week 2', unit: 'SD' }),
      baseline,
      false,
    );
    const file = draftFile(d);
    expect(file.concepts).toHaveLength(4);
    expect(file.matching.pairs).toHaveLength(1);
    expect(file.matching.pairs[0]).toMatchObject({
      ids: [1, 2],
      versions: [1, 1],
      state: 'pending',
      status: 'check',
      contrast: 'uncertainty',
      differences: ['time', 'unit', 'direction'],
    });
    expect(file.comparisons).toEqual([]);
    expect(compareReadings(d, 1, 2).assessment?.kind).toBeUndefined();
  });
  it('normalizes spelling conservatively and retains missing fields and incompatible contexts', () => {
    const check = (patch: StudyContext) =>
      comparisonQueue(add(first, { ...baseline, ...patch }))[0];
    expect(check({ population: '  GROUP   A ', comparator: 'control' }).status).toBe('aligned');
    expect(check({ unit: 'CM' }).status).toBe('check');
    expect(check({ population: 'Group B' }).status).toBe('separate');
    expect(check({ comparator: 'Other' }).status).toBe('separate');
    expect(check({ kind: 'relevance' })).toMatchObject({
      status: 'separate',
      differences: ['kind'],
    });
    expect(check({ comparator: ' ', time: undefined })).toMatchObject({
      status: 'incomplete',
      missing: ['comparator', 'time'],
    });
    expect(comparisonQueue(add(first))[0].status).toBe('incomplete');
  });
  it('prioritizes directions and reopens only a pair affected by a context edit', () => {
    const two = add(first, { ...baseline, direction: 'higher' });
    const three = add(two, { ...baseline, kind: 'relevance' });
    expect(comparisonQueue(three).map((m) => m.status)).toEqual([
      'aligned',
      'separate',
      'separate',
    ]);
    expect(comparisonQueue(three)[0].contrast).toBe('opposite');
    const assessed = recordComparison(
      {
        ...compareReadings({ ...three, step: 'matches' }, 1, 2),
        assessment: { ids: [1, 2], kind: 'divergence', reason: 'Different findings' },
      },
      at,
    );
    expect(assessed.step).toBe('matches');
    expect(comparisonQueue(assessed).map((pair) => pair.state)).toEqual([
      'pending',
      'pending',
      'reviewed',
    ]);
    const edit = beginLink(assessed, assessed.revisions[1]);
    const revised = recordLink(
      { ...edit, link: { ...edit.link, context: { ...edit.link.context, time: undefined } } },
      at,
    );
    expect(comparisonQueue(revised)[0]).toMatchObject({
      ids: [1, 2],
      state: 'stale',
      versions: [1, 2],
      status: 'incomplete',
    });
    expect(revised.revisions[1].link.context?.time).toBe('Week 1');
  });
  it('keeps reported counts separate and rejects malformed counts', () => {
    const count = { ...baseline, kind: 'count' as const, direction: undefined, unit: 'studies' };
    const initial = recordLink(
      {
        ...beginLink(first, first.revisions[0]),
        link: { ...first.link, context: { ...count, quantity: '08' } },
      },
      at,
    );
    const pair = add(initial, { ...count, quantity: '9' });
    expect(comparisonQueue(pair)[0]).toMatchObject({
      contrast: 'numbers',
      differences: ['quantity'],
    });
    expect(comparisonQueue(add(initial, { ...count, quantity: '8' }))[0].contrast).toBeUndefined();
    const edit = beginLink(pair, pair.revisions[2]);
    expect(
      recordIssue({ ...edit, link: { ...edit.link, context: { ...count, quantity: '9.5' } } }),
    ).toBe('matchInvalidCount');
  });
});
