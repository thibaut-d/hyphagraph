import type { Bulletin, Follow } from './cardFollowing';
import type { Corpus } from './model';
import { startReappraisal, recordReappraisal, publishReappraisal } from './reappraisal';
import type { useCopy } from './useCopy';

// A reader-only exercise. Replay the existing publication rules in isolation,
// without inserting a submission, decision or notice into the user's dossiers.
export function notificationExample(corpus: Corpus, copy: ReturnType<typeof useCopy>, now: number) {
  const { lang: language, t } = copy;
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  const note = t('pcDefaultNote');
  let file = startReappraisal(corpus, copy, ago(150));
  for (const action of ['adopt', 'revise', 'submit', 'approve'] as const) {
    file = recordReappraisal(
      file,
      { action, reason: note, checked: true },
      ago(140 - file.history.length * 20),
    );
  }
  const { release } = publishReappraisal(file, language, [], note, true, ago(60));
  if (!release) throw new Error('Missing notification exercise publication');
  const bulletins: Bulletin[] = [
    {
      key: 'screening',
      language,
      id: 'demo/first/hold',
      kind: 'suspended',
      number: 1,
      at: ago(180),
      reason: t('nfReason'),
    },
    {
      key: 'referral',
      language,
      id: 'demo/r17/glossary',
      kind: 'published',
      routine: true,
      number: 2,
      at: ago(10),
      reason: t('nfClarification'),
    },
  ];
  const follows: Follow[] = [release.key, ...bulletins.map((b) => b.key)].map((key) => ({
    key,
    language,
    seen: '',
  }));
  return { language, follows, release, bulletins };
}

// Replay only the current subscriptions. The FIRST hold arrives at the
// simulated clock time, after the two ordinary events earlier that morning.
export function subscriptionWeek(
  corpus: Corpus,
  copy: ReturnType<typeof useCopy>,
  follows: Follow[],
  now: number,
) {
  const clock = new Date(now);
  clock.setHours(10, 0, 0, 0);
  const time = clock.getTime();
  const example = notificationExample(corpus, copy, time);
  const bulletins: Bulletin[] = [
    { ...example.bulletins[0], at: clock.toISOString() },
    {
      key: 'exercise',
      language: copy.lang,
      id: 'demo/exercise/reference',
      at: new Date(time - 30 * 60000).toISOString(),
      kind: 'published',
      routine: true,
      number: 2,
      reason: copy.t('subExerciseNote'),
    },
  ];
  return {
    ...example,
    bulletins,
    follows: follows.filter((item) => item.language === copy.lang),
    time,
  };
}
export type NotificationExample = ReturnType<typeof notificationExample> & { time?: number };
