import { impactGraph, type Card } from './cardImpact';
import {
  jin2026,
  reassessmentKey,
  reviewFindings,
  receivePaper,
  versionState,
  type VersionBook,
} from './cardVersions';
import { acupunctureDependencies } from './acupunctureRetraction';
import { projectDependencies } from './dependencies';
import type { useCopy } from './useCopy';

// Figure-level readings for the bound example. The abstract alone cannot
// resolve the time-dependent fatigue results. Keep their denominators separate.
export const jinArticle =
  'https://www.dovepress.com/efficacy-of-acupuncture-in-patients-with-fibromyalgia-syndrome-a-meta--peer-reviewed-fulltext-article-JPR';
export const jinFigures = {
  pain: [
    {
      figure: '3A',
      short: true,
      trials: 16,
      n: 718,
      value: jin2026.value,
      lower: jin2026.lower,
      upper: jin2026.upper,
    },
  ],
  fatigue: [
    { figure: '4A', short: true, trials: 5, n: 248, value: -0.38, lower: -0.74, upper: -0.03 },
    { figure: '4B', short: false, trials: 3, n: 186, value: -0.25, lower: -0.61, upper: 0.12 },
  ],
} as const;

export type Assignment = { question: string; defer: boolean; reason: string };
export type Check = 'methods' | Card;
type LogEntry = { at: string } & (
  | { action: 'send'; actor: 'contribute'; targets: Card[]; instructions: Record<Card, Assignment> }
  | { action: 'check'; actor: 'review'; target: Check; note: string }
);
export type Reassessment = {
  key: string;
  instructions: Record<Card, Assignment>;
  log: LogEntry[];
  draftCursor?: { key: string; edition: number };
};

// Reuse the version intake and the existing dependency topology. The
// simulated retraction and its citations do not participate in this exercise.
export function beginReassessment(
  book: VersionBook,
  copy: ReturnType<typeof useCopy>,
  at: string,
): VersionBook {
  if (book.reassessment || book.revision) throw new Error('Publication already in review');
  const received = receivePaper(book, copy, at);
  const draft = (key: string) => ({ question: copy.t(key), defer: false, reason: '' });
  return {
    ...received,
    reassessment: {
      key: reassessmentKey(received),
      instructions: { pain: draft('rpAskPain'), fatigue: draft('rpAskFatigue') },
      log: [],
    },
  };
}

export function reassessmentState(book: VersionBook) {
  const plan = book.reassessment;
  if (!plan) throw new Error('Missing reassessment plan');
  const notes = reviewFindings(book);
  const cursor = plan.draftCursor;
  if (cursor && (cursor.key !== plan.key || cursor.edition !== book.revision!.edition.number))
    throw new Error('Mismatched reassessment draft cursor');
  const paper = book.revision!.paper;
  const impact = impactGraph(book);
  const findings = impact.direct.map((id) => ({
    id,
    citations: [
      { document: paper.source.id, passage: impact.routes(id)[0].passage },
      ...jinFigures[id].map((row) => ({
        document: paper.source.id,
        passage: paper.source.id + '-fig-' + row.figure,
      })),
    ],
  }));
  const projected = projectDependencies({ findings, cards: acupunctureDependencies.cards });
  const direct = projected.cards.filter((c) => c.paths.every((path) => path.via.length === 1));
  const downstream = projected.cards.filter((c) => c.paths.some((path) => path.via.length > 1));
  const checked = (target: Check) => !!notes[target];
  const lastSend = [...plan.log].reverse().find((e) => e.action === 'send');
  const remaining = impact.direct.filter((id) => !checked(id));
  const assigned = lastSend?.targets.filter((id) => !checked(id)) ?? [];
  const next: Check | undefined = assigned.length
    ? checked('methods')
      ? assigned[0]
      : 'methods'
    : undefined;
  const ready = remaining.length === 0;
  const stage = ready ? 'complete' : next ? 'review' : lastSend ? 'deferred' : 'draft';
  const selected = remaining.filter((id) => !plan.instructions[id].defer);
  const canSend =
    !next &&
    !!selected.length &&
    remaining.every((id) => {
      const item = plan.instructions[id];
      return !!(item.defer ? item.reason : item.question).trim();
    });
  return {
    plan,
    paper,
    findings,
    direct,
    downstream,
    checked,
    notes,
    selected,
    remaining,
    assigned,
    next,
    ready,
    stage,
    resumeDraft: stage === 'deferred' || (stage === 'draft' && !!cursor),
    canSend,
    lane: versionState(book).active
      ? undefined
      : ready || next
        ? ('review' as const)
        : ('contribute' as const),
  };
}

export function editAssignment(
  book: VersionBook,
  id: Card,
  patch: Partial<Assignment>,
): VersionBook {
  const { plan, next, remaining } = reassessmentState(book);
  if (next || !remaining.includes(id)) throw new Error('Assignment is locked');
  return {
    ...book,
    reassessment: {
      ...plan,
      draftCursor: { key: plan.key, edition: book.revision!.edition.number },
      instructions: { ...plan.instructions, [id]: { ...plan.instructions[id], ...patch } },
    },
  };
}

export function sendReassessment(book: VersionBook, at: string): VersionBook {
  const { plan, canSend, selected } = reassessmentState(book);
  if (!canSend) throw new Error('Incomplete or duplicate reassessment');
  const entry: LogEntry = {
    actor: 'contribute',
    at,
    action: 'send',
    targets: selected,
    instructions: structuredClone(plan.instructions),
  };
  return { ...book, reassessment: { ...plan, draftCursor: undefined, log: [...plan.log, entry] } };
}

export function checkReassessment(
  book: VersionBook,
  target: Check,
  note: string,
  at: string,
): VersionBook {
  const { plan, next } = reassessmentState(book);
  if (next !== target || !note.trim()) throw new Error('Unavailable or undocumented review scope');
  const entry: LogEntry = { actor: 'review', at, action: 'check', target, note: note.trim() };
  return { ...book, reassessment: { ...plan, log: [...plan.log, entry] } };
}
