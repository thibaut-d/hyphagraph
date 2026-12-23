import { describe, it, expect } from 'vitest';
import { mockWorkbench } from '../fixtures';
import { initialSelection } from '../model';
import { readViews } from '../savedViews';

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
    expect(read([view])).toEqual([view]);
    expect(read([{ name: 'legacy', selection: s }])[0].scope).toBeUndefined();
    for (const patch of [
      { focus: 'missing' },
      { expanded: ['missing'] },
      { zoom: '1' },
      { pins: [3] },
      { list: 1 },
      { reportId: '123' },
    ]) {
      expect(() => read([{ ...view, selection: { ...s, ...patch } }])).toThrow();
    }
    expect(() => read([view, view])).toThrow();
    expect(() => readViews(JSON.stringify([view]), corpus, 'other')).toThrow();
  });
});
