import { describe, it, expect } from 'vitest';
import { mockWorkbench } from '../fixtures';
import { initialSelection } from '../model';
import { readViews } from '../savedViews';
import { reportsFor } from '../reportSets';

describe('saved views', () => {
  it('round trips a named layout and rejects invalid references or another snapshot', async () => {
    const corpus = await mockWorkbench.load();
    const s = {
      ...initialSelection(corpus.questions[0]),
      zoom: 1.5,
      list: true,
      reading: 'hyper',
      pins: ['R18'],
    };
    const view = {
      name: 'Lettre',
      selection: s,
      scope: 'approvedOnly',
      policy: corpus.policyVersion,
    };
    const read = (object: unknown) => readViews(JSON.stringify(object), corpus, corpus.snapshot);
    expect(read([view])).toEqual({ items: [view], unavailable: 0 });
    expect(read([{ name: 'legacy', selection: s }]).items[0].scope).toBeUndefined();
    for (const patch of [
      { focus: 'missing' },
      { expanded: ['missing'] },
      { zoom: '1' },
      { pins: [3] },
      { pins: ['AC2'] },
      { pins: ['R18', 'R18'] },
      { expanded: ['R18', 'R18'] },
      { node: 'missing' },
      { participant: 'missing' },
      { list: 1 },
      { reportId: '123' },
    ]) {
      expect(read([{ ...view, selection: { ...s, ...patch } }])).toEqual({
        items: [],
        unavailable: 1,
      });
    }
    expect(read([null, view, view])).toEqual({ items: [view], unavailable: 2 });
    expect(readViews(JSON.stringify([view]), corpus, 'other').unavailable).toBe(1);
    expect(() => read({})).toThrow();
    expect(() => readViews('[', corpus, corpus.snapshot)).toThrow();
  });

  it('retains the selected publication and pins across findings in the same question', async () => {
    const corpus = await mockWorkbench.load();
    const q = corpus.questions.find((item) => item.reviewMap)!;
    const focus = 'AC2';
    const node = q.branches.find((b) => b.id === focus)!.term.name;
    const participant = q.assertions.find((a) => a.id === focus)!.estimate!.outcome;
    const other = q.branches.find((b) => b.id !== focus)!.term.name;
    const selection = {
      ...initialSelection(q),
      focus,
      node,
      participant,
      reading: 'hyper',
      reviewLayer: 'reports',
      reportId: reportsFor(q.reviewMap!, focus)[0].pmid,
      compareReports: true,
      isolateOutcome: true,
      pins: ['finding:' + other, 'finding:' + participant],
      zoom: 1.4,
      list: true,
    };
    const read = (updates: object) =>
      readViews(
        JSON.stringify([{ name: 'Reports', selection: { ...selection, ...updates } }]),
        corpus,
        corpus.snapshot,
      );
    expect(read({}).items[0].selection).toEqual(selection);
    for (const patch of [
      { reportId: 'unknown' },
      { participant: 'unknown' },
      { pins: ['finding:unknown'] },
      { node: 'R18' },
    ]) {
      expect(read(patch)).toEqual({ items: [], unavailable: 1 });
    }
  });

  it('binds a benchmark node to its measurement and snapshot', async () => {
    const corpus = await mockWorkbench.load();
    const q = corpus.questions.find((item) => item.series)!;
    const focus = 'B7';
    const node = q.assertions.find((a) => a.id === focus)!.observation!.protocol;
    const selection = {
      ...initialSelection(q),
      focus,
      node,
      reading: 'hyper',
      reviewLayer: 'reports',
    };
    const raw = JSON.stringify([{ name: 'Registry', selection }]);
    expect(readViews(raw, corpus, q.series!.snapshot).items[0].selection).toEqual(selection);
    expect(readViews(raw, corpus, corpus.snapshot).unavailable).toBe(1);
    const unrelated = q.assertions.find((a) => a.id === 'B1')!.observation!.protocol;
    expect(readViews(raw.replace(node, unrelated), corpus, q.series!.snapshot).unavailable).toBe(1);
  });
});
