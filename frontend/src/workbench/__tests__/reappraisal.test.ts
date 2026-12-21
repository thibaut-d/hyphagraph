import { describe, it, expect } from 'vitest';
import en from '../../i18n/workbench/en.json';
import { mockWorkbench } from '../fixtures';
import { issueNotice, noticeExample } from '../acupunctureNotice';
import { followedCards, markRead, setFollowing, type Follow } from '../cardFollowing';
import {
  startReappraisal,
  publishReappraisal,
  type GuidanceRelease,
  recordReappraisal,
  reappraisalStatus,
  type ReappraisalInput,
  type Reappraisal,
} from '../reappraisal';

const copy = { lang: 'en' as const, t: (key: string) => en[key as keyof typeof en] };
const at = '2026-12-19T13:00:00Z';
const start = async () => startReappraisal(await mockWorkbench.load(), copy, at);
const act = (file: Reappraisal, action: ReappraisalInput['action'], reason = 'Review time frame') =>
  recordReappraisal(file, { action, reason, checked: true }, at);

describe('Reassessing the same pain question', () => {
  const approved = async () =>
    act(
      act(act(act(await start(), 'adopt'), 'revise'), 'submit', ''),
      'approve',
      'Private assessment',
    );
  it('only publishes explicitly, in the approved language and from the signed snapshot', async () => {
    const file = await approved();
    expect(file.release).toBeUndefined();
    const publish = (value: Reappraisal) =>
      publishReappraisal(value, 'en', [], '  Reader summary  ', true, at);
    expect(() => publish({ ...file, history: file.history.slice(0, -1) })).toThrow();
    expect(() => publishReappraisal(file, 'fr', [], 'Reader summary', true, at)).toThrow();
    expect(() => publishReappraisal(file, 'en', [], 'Reader summary', false, at)).toThrow();
    expect(() => publishReappraisal(file, 'en', [], '   ', true, at)).toThrow();
    const live = publish({ ...file, draft: 'A later private edit' });
    expect(live.release).toMatchObject({
      number: 2,
      archived: file.oldText,
      wording: file.draft,
      note: 'Reader summary',
    });
    expect(JSON.stringify(live.release)).not.toContain('Private assessment');
    expect(live.release?.early).not.toBe(file.early);
    expect(reappraisalStatus(live).stage).toBe('published');
    expect(reappraisalStatus(live).last).toMatchObject({ action: 'publish', actor: 'review', at });
    expect(() => publish(live)).toThrow();
  });
  it('alerts existing followers once without exposing the private dossier', async () => {
    const file = await approved();
    const { q } = file.study;
    const followers = setFollowing([], q, 'en', undefined, true);
    const cards = (list: Follow[], release?: GuidanceRelease) =>
      followedCards(list, [q], [], 'en', release);
    expect(cards(followers, file.release)[0].unread).toBe(false);
    const { release } = publishReappraisal(file, 'en', [], 'Reader summary', true, at);
    const update = cards(followers, release)[0];
    expect(update.unread).toBe(true);
    expect(update.update?.reason).toBe('Reader summary');
    expect(cards(markRead(followers, update), release)[0].unread).toBe(false);
    expect(cards(setFollowing([], q, 'en', undefined, true, release), release)[0].unread).toBe(
      false,
    );
    expect(cards([], release)).toEqual([]);
    const french = setFollowing([], q, 'fr', undefined, true);
    expect(followedCards(french, [q], [], 'fr', release)[0].update).toBeUndefined();
  });
  it('does not replace another dossier or hide its suspension', async () => {
    const file = await approved();
    const other = noticeExample([], 3, 'Acupuncture?', copy, at);
    const paused = issueNotice(
      [other],
      other,
      'en',
      { kind: 'suspended', reason: 'Recheck', checked: true },
      at,
    );
    expect(() => publishReappraisal(file, 'en', [paused], 'Revised', true, at)).toThrow();
    const { release } = publishReappraisal(file, 'en', [], 'Revised', true, at);
    const { q } = file.study;
    const followers = setFollowing([], q, 'en', undefined, true);
    expect(followedCards(followers, [q], [paused], 'en', release)[0].update?.kind).toBe(
      'suspended',
    );
  });
  it('uses the early and overall estimates once with their distinct limits', async () => {
    const file = await start();
    expect(file.early.interval).toMatchObject({ value: -0.84, lower: -1.85, upper: 0.17 });
    expect(file.overall).toMatchObject({ value: -1.13, lower: -2.09, upper: -0.17 });
    expect(file.threshold.value).toBe(2);
    expect(file.counts).toMatchObject({ text: 8, table: 9 });
    expect(reappraisalStatus(file).active).toEqual(['PMID-23728665', 'PMID-30787631']);
    const held = act(file, 'hold');
    expect(reappraisalStatus(held).active).toEqual(file.original);
    const revised = act(held, 'adopt');
    expect(reappraisalStatus(revised).active).toEqual([...file.original, 'PMID-39165909']);
    expect(reappraisalStatus(revised).stage).toBe('card');
    expect(revised.history[1].sources).toContain(file.early.passageId);
    expect(revised.history[1].wording).toBeUndefined();
  });
  it('requires scientific review and leaves the editorial choice independent', async () => {
    const file = await start();
    expect(() => act(file, 'revise')).toThrow();
    expect(() => act(file, 'adopt', ' ')).toThrow();
    expect(() =>
      recordReappraisal(file, { action: 'adopt', reason: 'Unresolved count' }, at),
    ).toThrow();
    const card = act(file, 'adopt');
    const kept = act(card, 'retain');
    expect(reappraisalStatus(kept).last.wording).toEqual(file.oldText);
    expect(reappraisalStatus(kept).lane).toBeUndefined();
    expect(() => act(kept, 'revise')).toThrow();
    expect(() => act(card, 'approve')).toThrow();
    expect(() => act(card, 'revise', ' ')).toThrow();
  });
  it('routes revisions through both queues and keeps returned wording and actor history', async () => {
    const file = await start();
    const draft = act(act(file, 'adopt'), 'revise');
    expect(reappraisalStatus(draft).lane).toBe('contribute');
    expect(() => act({ ...draft, draft: draft.oldText }, 'submit')).toThrow();
    const sent = act(draft, 'submit', '');
    expect(reappraisalStatus(sent).lane).toBe('review');
    const correction = act(sent, 'return', 'Specify duration');
    expect(() => act(correction, 'submit')).toThrow();
    const newText = 'Short-term pain relief remains uncertain.';
    const done = act(act({ ...correction, draft: newText }, 'submit', ''), 'approve');
    expect(reappraisalStatus(done).last.wording).toBe(newText);
    expect(done.history[2]).toMatchObject({ actor: 'contribute', wording: draft.draft });
    expect(done.history[3]).toMatchObject({ actor: 'review', reason: 'Specify duration' });
    expect(done.oldText).toBe(file.oldText);
    expect(done.guidance).toEqual(file.guidance);
    expect(file.history).toHaveLength(0);
  });
  it('rejects a changed subgroup rather than replaying a stale interpretation', async () => {
    const corpus = structuredClone(await mockWorkbench.load());
    const comparison = corpus.questions.find((q) => q.key === 'acupuncture')!.reviewMap!.overview
      .interpretation!;
    comparison.early.interval.upper = -0.1;
    expect(() => startReappraisal(corpus, copy, at)).toThrow(/replay/);
  });
});
