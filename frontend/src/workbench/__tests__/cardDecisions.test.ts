import { describe, expect, it } from 'vitest';
import { mockWorkbench } from '../fixtures';
import { acupunctureExample, acupunctureProjection } from '../acupunctureCase';
import { manualConsensus } from '../manualConsensus';
import { draftFile, beginLink, recordLink, currentLinks } from '../manual';
import {
  reviewItems,
  reviewState,
  recordCardDecision,
  canRecord,
  type Input,
} from '../cardDecisions';
import en from '../../i18n/workbench/en.json';

const at = '2026-12-19T13:00:00Z';
const approve: Input = {
  action: 'approve',
  checked: true,
  reason: 'Passage checked',
  proposal: '',
};
const request: Input = {
  action: 'request',
  checked: false,
  reason: 'Specify comparator',
  proposal: '',
};
const proposed: Input = {
  action: 'propose',
  checked: false,
  reason: 'Specified comparator',
  proposal: 'Relief compared with sham remains uncertain.',
};
const copy = { lang: 'en' as const, t: (key: string) => en[key as keyof typeof en] };
async function setup() {
  const corpus = await mockWorkbench.load();
  const draft = acupunctureExample(corpus, 'en');
  const study = acupunctureProjection(manualConsensus(draft)!, corpus)!;
  const [guidance, effect, benefit] = reviewItems(study, true, copy);
  return { draft, study, guidance, effect, benefit, corpus };
}
describe('Simulated second reading', () => {
  it('requires a checked source for approval, an explicit action and a reason', async () => {
    const { draft, effect } = await setup();
    const state = reviewState([], effect);
    expect(canRecord(state, { ...approve, checked: false })).toBe(false);
    expect(canRecord(state, { ...request, reason: ' ' })).toBe(false);
    expect(canRecord(state, { ...approve, action: undefined })).toBe(false);
    expect(() => recordCardDecision(draft, effect, proposed, at)).toThrow();
  });
  it('keeps decisions independent and the journal out of the evidence file', async () => {
    const { draft, study, guidance, effect, benefit } = await setup();
    const one = recordCardDecision(draft, guidance, approve, at);
    const two = recordCardDecision(one, effect, request, at);
    const three = recordCardDecision(two, benefit, { ...request, action: 'defer' }, at);
    const log = three.cardDecisions!;
    expect(log[1].item.sources.map((s) => s.id)).toEqual([
      'PMID-23728665-analysis-2.1',
      'PMID-30787631-abstract-results',
    ]);
    expect(log[2].item.sources.slice(2).map((s) => s.url)).toEqual([
      expect.stringMatching(/#page=6$/),
      expect.stringMatching(/#page=12$/),
    ]);
    expect([guidance, effect, benefit].map((i) => reviewState(log, i).status)).toEqual([
      'approve',
      'request',
      'defer',
    ]);
    expect(reviewItems(study, false, copy)).toEqual([effect, benefit]);
    expect(reviewState(log, { ...guidance, lang: 'fr' }).status).toBe('pending');
    expect(draftFile(three)).toEqual(draftFile(draft));
  });
  it('separates proposal, renewed review and reopening without discarding history', async () => {
    const { draft, effect } = await setup();
    const one = recordCardDecision(draft, effect, request, at);
    expect(() => recordCardDecision(one, effect, approve, at)).toThrow();
    expect(() =>
      recordCardDecision(one, effect, { ...proposed, proposal: effect.wording }, at),
    ).toThrow();
    const two = recordCardDecision(one, effect, proposed, at);
    expect(reviewState(two.cardDecisions!, effect)).toMatchObject({
      candidate: proposed.proposal,
      applied: effect.wording,
    });
    const three = recordCardDecision(two, effect, approve, at);
    expect(reviewState(three.cardDecisions!, effect).applied).toBe(proposed.proposal);
    const four = recordCardDecision(three, effect, { ...request, action: 'reopen' }, at);
    expect(reviewState(four.cardDecisions!, effect).applied).toBe(effect.wording);
    expect(four.cardDecisions!.map((e) => [e.actor, e.supersedes])).toEqual([
      ['reviewer', undefined],
      ['author', 1],
      ['reviewer', 2],
      ['reviewer', 3],
    ]);
    expect(draftFile(four).validation).toBe('unreviewed');
  });
  it('invalidates only the affected decision on a later source revision', async () => {
    const { draft, corpus, benefit, guidance } = await setup();
    const d = recordCardDecision(
      recordCardDecision(draft, guidance, approve, at),
      benefit,
      approve,
      at,
    );
    const edit = beginLink(d, currentLinks(d)[2]);
    const changed = recordLink(
      { ...edit, link: { ...edit.link, condition: 'Mixed follow-up times' } },
      at,
    );
    const newStudy = acupunctureProjection(manualConsensus(changed)!, corpus)!;
    const [position, , updated] = reviewItems(newStudy, true, copy);
    expect(reviewState(changed.cardDecisions!, position).status).toBe('approve');
    expect(reviewState(changed.cardDecisions!, updated).status).toBe('stale');
    expect(reviewState(changed.cardDecisions!, updated).applied).toBe(updated.wording);
  });
});
