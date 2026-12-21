import { describe, expect, it } from 'vitest';
import en from '../../i18n/workbench/en.json';
import { mockWorkbench } from '../fixtures';
import { followedCards, markRead, setFollowing, type FollowedCard } from '../cardFollowing';
import { subscriptionWeek } from '../notificationExample';
import { applyPreferences, coverage, deliveryPlan, nextDelivery } from '../subscriptions';

const copy = { lang: 'en' as const, t: (key: string) => en[key as keyof typeof en] };
const saturday = new Date(2026, 11, 19, 10).getTime();
const monday = new Date(2026, 11, 21, 8).getTime();
const both = { topics: ['fibromyalgia', 'acupuncture'], weekday: 1 };
async function setup() {
  const corpus = await mockWorkbench.load();
  const { questions } = corpus;
  const follows = applyPreferences([], questions, 'en', both, []);
  const sample = subscriptionWeek(corpus, copy, follows, saturday);
  const read = (subscriptions = sample.follows) =>
    followedCards(subscriptions, questions, [], 'en', sample.release, sample.bulletins);
  return { questions, read, sample, follows };
}
const keys = (cards: FollowedCard[]) => cards.map((c) => c.question.key);

describe('Topic subscriptions and scheduled delivery', () => {
  it('combines matching topics once and maintains independent follows and languages', async () => {
    const { questions, follows, read } = await setup();
    expect(coverage(questions, both.topics, [])).toHaveLength(3);
    expect(follows.map((f) => f.key).sort()).toEqual(['acupuncture', 'exercise', 'screening']);
    const card = read().find((c) => c.question.key === 'acupuncture')!;
    expect(card.topics).toEqual(both.topics);
    const pin = setFollowing(markRead(follows, card), card.question, 'en', undefined, true);
    const foreign = setFollowing(pin, card.question, 'fr', undefined, true);
    const one = applyPreferences(foreign, questions, 'en', { topics: ['acupuncture'] }, []);
    expect(read(one)).toHaveLength(1);
    expect(read(one)[0].unread).toBe(false);
    const none = applyPreferences(one, questions, 'en', { topics: [] }, []);
    expect(none).toHaveLength(2);
    expect(none.find((f) => f.language === 'fr')).toBe(foreign.find((f) => f.language === 'fr'));
    const unpinned = setFollowing(pin, card.question, 'en', undefined, false);
    expect(read(unpinned)).toHaveLength(3);
    expect(applyPreferences(unpinned, questions, 'en', { topics: [] }, [])).toHaveLength(0);
  });

  it('always routes urgent events now, then delivers one issue without marking anything read', async () => {
    const { read } = await setup();
    const before = deliveryPlan(read(), 1, saturday);
    expect(before.next).toBe(monday);
    expect(before.pending).toBe(2);
    expect(keys(before.inbox.filter((c) => c.unread))).toEqual(['screening']);
    expect(deliveryPlan(read(), 1, monday - 1).issues.size).toBe(0);
    const after = deliveryPlan(read(), 1, monday);
    expect(after.pending).toBe(0);
    expect(keys(after.issues.get(monday)!)).toEqual(['acupuncture', 'exercise']);
    expect(after.issues.get(monday)!.every((c) => c.unread)).toBe(true);
    expect(after.inbox[0].update?.kind).toBe('suspended');
    expect(deliveryPlan(read(), undefined, saturday).inbox.every((c) => c.unread)).toBe(true);
  });

  it('keeps the same order and the actual read status when returning from a card', async () => {
    const { read, follows } = await setup();
    const [card] = deliveryPlan(read(), 1, monday).issues.get(monday)!;
    const next = deliveryPlan(read(markRead(follows, card)), 1, monday).issues.get(monday)!;
    expect(keys(next)).toEqual(['acupuncture', 'exercise']);
    expect(next.map((c) => c.unread)).toEqual([false, true]);
  });

  it('preserves cautions and restoration notices, excludes old announcements and skips unrelated topics', async () => {
    const { read, questions, sample } = await setup();
    const [hold] = read();
    const warning = { ...hold, update: { ...hold.update!, kind: 'warning' as const } };
    const restored = {
      ...hold,
      update: { ...hold.update!, kind: 'published' as const, resolution: 'noticeRestored' },
    };
    for (const c of [warning, restored]) expect(deliveryPlan([c], 1, saturday).inbox).toEqual([c]);
    const current = applyPreferences(
      [],
      questions,
      'en',
      { topics: ['acupuncture'] },
      [],
      sample.release,
    );
    const plan = deliveryPlan(read(current), 1, monday);
    expect(plan.inbox).toHaveLength(1);
    expect(plan.inbox[0].unread).toBe(false);
    expect(plan.issues.size).toBe(0);
    expect(followedCards(current, questions, [], 'fr', sample.release, sample.bulletins)).toEqual(
      [],
    );
  });

  it('uses a strict local 08:00 boundary, including the calendar week across DST', () => {
    expect(nextDelivery(monday - 1, 1)).toBe(monday);
    expect(nextDelivery(monday, 1)).toBe(new Date(2026, 11, 28, 8).getTime());
    expect(nextDelivery(new Date(2026, 2, 23, 10).getTime(), 1)).toBe(
      new Date(2026, 2, 30, 8).getTime(),
    );
    expect(() => nextDelivery(saturday, 7)).toThrow();
  });

  it('reschedules pending entries to the next future occurrence without requeuing delivered events', async () => {
    const { read, questions, follows } = await setup();
    const sunday = new Date(2026, 11, 20, 12).getTime();
    const pending = deliveryPlan(read(), 1, sunday);
    const changed = applyPreferences(
      follows,
      questions,
      'en',
      { ...both, weekday: 0 },
      [],
      undefined,
      pending.inbox,
    );
    expect(deliveryPlan(read(changed), 0, sunday, sunday).pending).toBe(2);
    const delivered = applyPreferences(follows, questions, 'en', both, [], undefined, read());
    expect(deliveryPlan(read(delivered), 1, sunday).pending).toBe(0);
    expect(read(delivered).every((c) => c.unread)).toBe(true);
  });
});
