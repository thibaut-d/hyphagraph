import { currentEdition, currentNotice } from './editorialCard';
import type { GraphFile } from './graphSubmission';
import type { Question } from './model';
import type { GuidanceRelease } from './reappraisal';
import { readingFile, resolvedNotice, type Destination } from './publication';

type Language = Destination['language'];
export type Follow = {
  key: string;
  language: Language;
  seen: string;
  // The event already on the card when following started is never backfilled.
  baseline?: string;
  topics?: string[];
  topicOnly?: boolean;
};
export type InboxFilter = 'all' | 'unread' | 'alerts';
export type Bulletin = {
  key: string;
  language: Language;
  id: string;
  at: string;
  number: number;
  reason: string;
} & ({ kind: 'published'; routine: true } | { kind: 'suspended' });
export type PublicUpdate = {
  id: string;
  at: string;
  number: number;
  reason: string;
  kind: 'published' | 'warning' | 'suspended';
  resolution?: string;
  revised?: boolean;
  routine?: boolean;
};
export type FollowedCard = {
  question: Question;
  language: Language;
  update?: PublicUpdate;
  unread: boolean;
  topics?: string[];
  baseline?: string;
  queued?: boolean;
};

// Reconstruct only the latest public event. Incoming papers, work in progress
// and private approvals never become messages. Identical timestamps are valid.
export function publicUpdate(
  file?: GraphFile,
  release?: GuidanceRelease,
  bulletin?: Bulletin,
): PublicUpdate | undefined {
  if (!file && !release) return bulletin;
  if (!file && release)
    return {
      id: ['reappraisal', release.key, release.lang, release.number, release.at].join('/'),
      number: release.number,
      at: release.at,
      kind: 'published',
      resolution: undefined,
      reason: release.note,
      revised: true,
    } as const;
  const edition = file && currentEdition(file);
  if (!file || !edition) return;
  const notice = currentNotice(file);
  const kind = notice?.kind ?? 'published';
  return {
    id: [file.id, edition.number, kind].join('/'),
    number: edition.number,
    at: notice?.at ?? edition.at,
    kind,
    resolution: !notice ? resolvedNotice(file, edition) : undefined,
    reason: notice?.reason ?? edition.reason,
  } as const;
}

export function followState(follows: Follow[], question: Question, language: Language) {
  return follows.find((item) => item.key === question.key && item.language === language);
}

export function setFollowing(
  follows: Follow[],
  question: Question,
  language: Language,
  file: GraphFile | undefined,
  enabled: boolean,
  release?: GuidanceRelease,
  bulletin?: Bulletin,
): Follow[] {
  const existing = followState(follows, question, language);
  if (existing?.topics?.length)
    return follows.map((item) => (item === existing ? { ...existing, topicOnly: !enabled } : item));
  if (!enabled) return follows.filter((item) => item !== existing);
  if (existing) return follows;
  if (file && (file.target?.key !== question.key || file.target.language !== language))
    throw new Error('Follow target does not match the reading');
  if (release && (release.key !== question.key || release.lang !== language))
    throw new Error('Follow target does not match the revised guidance');
  if (bulletin && (bulletin.key !== question.key || bulletin.language !== language))
    throw new Error('Follow target does not match the bulletin');
  const baseline = publicUpdate(file, release, bulletin)?.id ?? '';
  return [...follows, { key: question.key, language, seen: baseline, baseline }];
}

export function markRead(follows: Follow[], { question, language, update }: FollowedCard) {
  const existing = followState(follows, question, language);
  if (!existing || !update) return follows;
  return follows.map((item) => (item === existing ? { ...item, seen: update.id } : item));
}

// Classify from the published event, never from keywords in editorial text.
// A publication without an explicit impact is not safe to bulk acknowledge.
export function impact(update?: PublicUpdate) {
  if (!update) return 'quiet';
  if (update.kind === 'suspended') return 'urgent';
  if (update.kind === 'warning') return 'warning';
  if (update.revised) return 'change';
  if (update.routine) return 'routine';
  return 'edition';
}

export function inboxGroups(cards: FollowedCard[]) {
  const unread = cards.filter((c) => c.unread);
  const alerts = cards.filter((c) => impact(c.update) === 'urgent');
  const routine = unread.filter((c) => impact(c.update) === 'routine');
  return { all: cards, alerts, unread, routine };
}

function rank({ update, unread }: FollowedCard, prioritizeUnread = true) {
  const priority = unread || !prioritizeUnread;
  switch (impact(update)) {
    case 'urgent':
      return 6;
    case 'warning':
      return 5;
    case 'change':
      return priority ? 4 : 1;
    case 'edition':
      return priority ? 3 : 1;
    case 'routine':
      return priority ? 2 : 1;
    case 'quiet':
      return 0;
  }
}

export function orderByImpact(a: FollowedCard, b: FollowedCard) {
  return (
    rank(b, false) - rank(a, false) ||
    (b.update?.at ?? '').localeCompare(a.update?.at ?? '') ||
    a.question.key.localeCompare(b.question.key)
  );
}

export function followedCards(
  follows: Follow[],
  questions: Question[],
  files: GraphFile[],
  language: Language,
  release?: GuidanceRelease,
  bulletins?: Bulletin[],
): FollowedCard[] {
  const cards: FollowedCard[] = [];
  for (const item of follows) {
    if (item.language !== language) continue;
    const question = questions.find((q) => q.key === item.key);
    if (!question) throw new Error('Missing followed question');
    const update = publicUpdate(
      readingFile(files, item.key, language),
      release?.key === item.key && release.lang === language ? release : undefined,
      bulletins?.find((b) => b.key === item.key && b.language === language),
    );
    cards.push({
      question,
      language,
      update,
      unread: !!update && item.seen !== update.id,
      topics: item.topics,
      baseline: item.baseline,
    });
  }
  return cards.sort(
    (a, b) =>
      rank(b) - rank(a) ||
      Number(b.unread) - Number(a.unread) ||
      (b.update?.at ?? '').localeCompare(a.update?.at ?? ''),
  );
}
