import { describe, expect, it } from 'vitest';
import en from '../../i18n/workbench/en.json';
import { mockWorkbench } from '../fixtures';
import { notificationExample } from '../notificationExample';
import { followedCards, impact, inboxGroups, markRead, setFollowing } from '../cardFollowing';
import { noticeExample, issueNotice } from '../acupunctureNotice';

const copy = { lang: 'en' as const, t: (key: string) => en[key as keyof typeof en] };
const at = '2026-12-19T13:00:00Z';
async function setup() {
  const corpus = await mockWorkbench.load();
  const { follows, release, bulletins } = notificationExample(corpus, copy, Date.parse(at));
  const read = (subscriptions = follows) =>
    followedCards(subscriptions, corpus.questions, [], 'en', release, bulletins);
  return { read, questions: corpus.questions, release, bulletins, follows };
}

describe('Practitioner notifications', () => {
  it('pins the oldest suspension, even after reading it, and exposes only routine changes for bulk actions', async () => {
    const { read, follows } = await setup();
    const cards = read();
    expect(cards.map((c) => impact(c.update))).toEqual(['urgent', 'change', 'routine']);
    expect(cards[0].update!.at < cards[2].update!.at).toBe(true);
    const seen = markRead(follows, cards[0]);
    const next = inboxGroups(read(seen));
    expect(next.all[0]).toMatchObject({ unread: false, update: { kind: 'suspended' } });
    expect(next.alerts).toEqual([next.all[0]]);
    expect(next.unread).toHaveLength(2);
    expect(next.routine.map((c) => c.question.key)).toEqual(['referral']);
    const after = inboxGroups(read(next.routine.reduce(markRead, seen)));
    expect(after.unread.map((c) => c.question.key)).toEqual(['acupuncture']);
    expect(after.alerts).toEqual(next.alerts);
    expect(follows.every((f) => !f.seen)).toBe(true);
  });

  it('limits events to their language and never resends a prior alert when following again', async () => {
    const { read, questions, release, bulletins, follows } = await setup();
    const q = read()[0].question;
    const removed = setFollowing(follows, q, 'en', undefined, false);
    expect(read(removed)).toHaveLength(2);
    const again = setFollowing(removed, q, 'en', undefined, true, undefined, bulletins[0]);
    expect(read(again)[0]).toMatchObject({ unread: false, update: { kind: 'suspended' } });
    const french = setFollowing(again, q, 'fr', undefined, true);
    expect(
      followedCards(french, questions, [], 'fr', release, bulletins)[0].update,
    ).toBeUndefined();
    expect(() => setFollowing(again, q, 'fr', undefined, true, undefined, bulletins[0])).toThrow();
  });

  it('prefers the actual publication, distinguishes a warning and never treats an unclassified change as routine', async () => {
    const { questions, release, bulletins, follows } = await setup();
    const file = noticeExample([], 3, 'Acupuncture?', copy, at);
    const published = followedCards(follows, questions, [file], 'en', release, bulletins);
    expect(impact(published.find((c) => c.question.key === 'acupuncture')?.update)).toBe('edition');
    const warning = issueNotice(
      [file],
      file,
      'en',
      { kind: 'warning', reason: 'Review pending', checked: true },
      at,
    );
    const cards = followedCards(follows, questions, [warning], 'en', release, bulletins);
    expect(cards.map((c) => impact(c.update))).toEqual(['urgent', 'warning', 'routine']);
    expect(inboxGroups(cards).alerts).toHaveLength(1);
  });
});
