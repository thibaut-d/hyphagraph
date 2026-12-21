import type { Question } from './model';
import {
  impact,
  setFollowing,
  orderByImpact,
  type Follow,
  type FollowedCard,
} from './cardFollowing';
import type { GraphFile } from './graphSubmission';
import type { GuidanceRelease } from './reappraisal';
import { readingFile } from './publication';

export type Preferences = { topics: string[]; weekday?: number; changedAt?: number };
export const immediate: Preferences = { topics: [] };

export function coverage(questions: Question[], topics: string[], direct: Follow[]) {
  return questions.flatMap((question) => {
    const matched = question.subscriptionTopics?.filter((topic) => topics.includes(topic)) ?? [];
    const pinned = direct.some((item) => item.key === question.key && !item.topicOnly);
    return pinned || matched.length ? [{ question, matched, pinned }] : [];
  });
}

// Reconcile the union for one language. Keep receipts and direct subscriptions
// when a second topic matches, or when just one subscription is removed.
export function applyPreferences(
  follows: Follow[],
  questions: Question[],
  language: Follow['language'],
  preferences: Preferences,
  files: GraphFile[],
  release?: GuidanceRelease,
  alreadyDelivered: FollowedCard[] = [],
) {
  const local = follows.filter((item) => item.language === language);
  const updated = coverage(questions, preferences.topics, local).map(
    ({ question, matched, pinned }) => {
      const existing = local.find((item) => item.key === question.key);
      const item =
        existing ??
        setFollowing(
          [],
          question,
          language,
          readingFile(files, question.key, language),
          true,
          release?.key === question.key && release.lang === language ? release : undefined,
        )[0];
      const delivered = alreadyDelivered.find(
        (card) => card.question.key === item.key && card.language === language,
      )?.update;
      return {
        ...item,
        topics: matched,
        topicOnly: !pinned,
        baseline: delivered?.id ?? item.baseline,
      };
    },
  );
  return [...follows.filter((item) => item.language !== language), ...updated];
}

// Calendar arithmetic respects a local offset change between two delivery days.
export function nextDelivery(after: number, weekday: number) {
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 || !Number.isFinite(after))
    throw new Error('Invalid local delivery date');
  const date = new Date(after);
  date.setDate(date.getDate() + ((weekday - date.getDay() + 7) % 7));
  date.setHours(8, 0, 0, 0);
  if (date.getTime() <= after) date.setDate(date.getDate() + 7);
  return date.getTime();
}

export function deliveryPlan(
  cards: FollowedCard[],
  weekday: number | undefined,
  now: number,
  changedAt = 0,
) {
  const issues = new Map<number, FollowedCard[]>();
  let pending = 0;
  const inbox = cards.map((card) => {
    const { update } = card;
    const type = impact(update);
    if (
      weekday === undefined ||
      !update ||
      update.id === card.baseline ||
      type === 'urgent' ||
      type === 'warning' ||
      update.resolution
    )
      return card;
    // Rescheduling a pending item must never assign it to an elapsed slot.
    const slot = nextDelivery(Math.max(changedAt, Date.parse(update.at)), weekday);
    if (slot > now) {
      ++pending;
      // Delivery is deferred, never the card itself or a reader's ability to open it.
      return { ...card, update: undefined, unread: false, queued: true };
    }
    const group = issues.get(slot) ?? [];
    group.push(card);
    issues.set(slot, group);
    return card;
  });
  // Reading one entry should not reorder an already issued summary.
  for (const group of issues.values()) group.sort(orderByImpact);
  return {
    inbox,
    pending,
    issues,
    next: weekday === undefined ? undefined : nextDelivery(now, weekday),
  };
}

export type DeliveryPlan = ReturnType<typeof deliveryPlan>;
