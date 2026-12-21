import { describe, it, expect } from 'vitest';
import en from '../../i18n/workbench/en.json';
import { mockWorkbench } from '../fixtures';
import {
  contributionStatus,
  startContribution,
  recordContribution,
  inspectAddition,
  incomingCoverage,
  type ReviewInput,
} from '../contributionReview';
import { reportLabel } from '../reportSets';

const copy = { lang: 'en' as const, t: (key: string) => en[key as keyof typeof en] };
const at = '2026-12-19T13:00:00Z';
const keep: ReviewInput = {
  action: 'context',
  checked: true,
  reason: '  Already in the overview  ',
};
const approve: ReviewInput = { action: 'approve', checked: true, reason: 'No stronger wording' };
async function fixture() {
  const corpus = await mockWorkbench.load();
  return { corpus, file: startContribution(corpus, copy, at) };
}
describe('Incoming review contribution', () => {
  it('compares one figure with the union of both outcome rosters and preserves all discrepancies', async () => {
    const { file } = await fixture();
    const { coverage: c } = contributionStatus(file);
    expect(c.additionalByColumn.map((x) => x.additional.length)).toEqual([7, 3]);
    expect(c.added.map((p) => reportLabel(p.report))).toEqual(['Mawla (2021)', 'Sprott (1998)']);
    expect(c.added.map((p) => p.row.detail!.interval)).toMatchObject([
      { value: -0.22, lower: -0.69, upper: 0.24 },
      { value: -0.38, lower: -1.27, upper: 0.5 },
    ]);
    expect(c.repeated).toHaveLength(10);
    expect(c.different.map((p) => p.report.author).sort()).toEqual(['Assefi', 'Harris', 'Vas']);
    expect(c.absent.map((p) => reportLabel(p.report))).toEqual(['Harris (2008)']);
    expect(c.review).toMatchObject({
      interval: { value: -0.42, lower: -0.66, upper: -0.17 },
      i2: 58,
      assessedBy: 'AC3',
    });
    expect(() => incomingCoverage({ ...file.study.map, overlapRoster: undefined })).toThrow(
      'Missing analysis',
    );
  });
  it('requires both added articles before recording a contextual source, then a separate card decision', async () => {
    const { corpus, file } = await fixture();
    const raw = JSON.stringify(corpus);
    const { added, repeated } = contributionStatus(file).coverage;
    expect(() => inspectAddition(file, repeated[0].key, at)).toThrow();
    const one = inspectAddition(file, added[0].key, at);
    expect(() => inspectAddition(one, added[0].key, at)).toThrow();
    expect(() => recordContribution(one, keep, at)).toThrow();
    const two = inspectAddition(one, added[1].key, at);
    expect(() => recordContribution(two, approve, at)).toThrow();
    expect(() => recordContribution(two, { ...keep, checked: false }, at)).toThrow();
    const signedGraph = recordContribution(two, keep, at);
    expect(contributionStatus(signedGraph).step).toBe('card');
    expect(signedGraph.journal[2]).toMatchObject({
      reason: 'Already in the overview',
      step: 'graph',
      actor: 'local-reviewer',
      at,
    });
    expect(() => recordContribution(signedGraph, keep, at)).toThrow();
    expect(() => recordContribution(signedGraph, { ...approve, reason: '  ' }, at)).toThrow();
    const approved = recordContribution(signedGraph, approve, at);
    expect(contributionStatus(approved).step).toBe('approved');
    expect(() => recordContribution(approved, approve, at)).toThrow();
    expect(approved.study.q.assertions).toEqual(file.study.q.assertions);
    expect(approved.card).toEqual(file.card);
    expect(file.journal).toHaveLength(0);
    expect(JSON.stringify(corpus)).toBe(raw);
  });
  it('keeps a deferral and its rationale without bypassing the remaining checks', async () => {
    const { file } = await fixture();
    const pause: ReviewInput = { action: 'defer', checked: false, reason: 'Verify comparator' };
    const held = recordContribution(file, pause, at);
    expect(contributionStatus(held)).toMatchObject({ step: 'graph', deferred: true });
    const checked = contributionStatus(held).pending.reduce(
      (f, p) => inspectAddition(f, p.key, at),
      held,
    );
    const next = recordContribution(checked, keep, at);
    const paused = recordContribution(next, pause, at);
    expect(contributionStatus(paused)).toMatchObject({ step: 'card', deferred: true });
    expect(() => recordContribution(paused, { ...approve, checked: false }, at)).toThrow();
    expect(recordContribution(paused, approve, at).journal.map((e) => e.action)).toEqual([
      'defer',
      'inspect',
      'inspect',
      'context',
      'defer',
      'approve',
    ]);
  });
});
