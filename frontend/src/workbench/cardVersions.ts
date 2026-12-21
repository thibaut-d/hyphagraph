import type { Corpus, Source } from './model';
import {
  acupunctureExample,
  acupunctureProjection,
  type AcupunctureProjection,
} from './acupunctureCase';
import { manualConsensus, type ManualProjection } from './manualConsensus';
import { reviewItems, type CardItem } from './cardDecisions';
import type { useCopy } from './useCopy';
import type { ImpactDecision } from './cardImpact';
import type { Check, Reassessment } from './reassessment';

type Copy = ReturnType<typeof useCopy>;
export function editionDate(value: string, lang: string) {
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(value.length === 10 ? value + 'T12:00:00' : value),
  );
}
type Topic = { population: string; intervention: string; outcome: string };
type Incoming = Topic & {
  fatigue: { outcome: string; passageId: string; summary: string; subgroup: string };
  source: Source;
  published: string;
  methods: string;
  comparator: string;
  unit: string;
  value: number;
  lower: number;
  upper: number;
  i2: number;
};
// The abstract count covers the review, not necessarily the pain analysis.
export const jin2026: Incoming = {
  fatigue: {
    outcome: 'fatigueLevel',
    passageId: 'PMID-41919066-abstract-fatigue',
    summary: 'ciFatigueResult',
    subgroup: 'ciFatigueSubgroup',
  },
  source: {
    id: 'PMID-41919066',
    passageId: 'PMID-41919066-abstract-pain',
    language: 'en',
    citation: 'Jin et al. · 2026',
    publication: {
      type: 'metaAnalysis',
      issuer: 'Journal of Pain Research',
      authors: 'Jin et al.',
      year: 2026,
      jurisdiction: null,
      title: 'Efficacy of Acupuncture in Patients with Fibromyalgia Syndrome: A Meta-Analysis',
    },
    url: 'https://pubmed.ncbi.nlm.nih.gov/41919066/#abstract',
    excerpt: 'acupuncture significantly improved pain (SMD = -0.72, 95% CI: -1.02 to -0.41',
  },
  methods: 'conventional treatment, with or without sham acupuncture',
  population: 'fibromyalgia-adults',
  intervention: 'acupuncture',
  outcome: 'intensity',
  published: '2026-02-03',
  comparator: 'mixed',
  unit: 'standardDeviations',
  value: -0.72,
  lower: -1.02,
  upper: -0.41,
  i2: 70.86,
};

type Edition = {
  number: number;
  effect: string;
  addition?: string;
  papers: Source[];
};
type Event = {
  kind: 'receive' | 'defer' | 'approve' | 'activate';
  at: string;
  reason?: string;
};
export type VersionBook = {
  boundaries: { id: string; reference: string; source: Source }[];
  impactDecisions: ImpactDecision[];
  reassessment?: Reassessment;
  lang: Copy['lang'];
  group: ManualProjection;
  study: AcupunctureProjection;
  snapshot: string;
  topic: Topic;
  baseline: Edition;
  validated: string;
  items: CardItem[];
  revision?: { paper: Incoming; edition: Edition };
  events: Event[];
};

// A separate simulated publication history. Never take wording from an unapproved draft.
// Clone the joint graph once so the evidence view keeps its shared row identities.
export function startVersions(corpus: Corpus, copy: Copy): VersionBook {
  const group = manualConsensus(acupunctureExample(corpus, copy.lang));
  const study = group && acupunctureProjection(group, corpus);
  if (!group || !study || study.barrier || !study.brief.guidance)
    throw new Error('Missing version exercise evidence');
  const snapshot = structuredClone({ group, study });
  const activity = corpus.questions.find((q) => q.key === 'exercise')?.brief?.guidance;
  const referral = corpus.questions
    .find((q) => q.key === 'referral')
    ?.assertions.find((a) => a.id === 'R17');
  return {
    boundaries: structuredClone([
      { id: 'guidance', ...study.brief.guidance },
      ...(activity ? [{ id: 'activity', ...activity }] : []),
      ...(referral ? [{ id: 'referral', reference: 'R.17', source: referral.source }] : []),
    ]),
    impactDecisions: [],
    ...snapshot,
    lang: copy.lang,
    snapshot: corpus.snapshot,
    topic: {
      population: 'fibromyalgia-adults',
      intervention: study.q.key,
      outcome: study.overview.estimate!.outcome,
    },
    baseline: { number: 1, effect: copy.t('cvEffect'), papers: snapshot.study.sources },
    validated: '2026-01-15',
    items: reviewItems(snapshot.study, true, copy),
    events: [],
  };
}

export function versionState(book: VersionBook) {
  const last = book.events.length ? book.events[book.events.length - 1] : undefined;
  const status: Event['kind'] | 'watch' = last?.kind ?? 'watch';
  const active = last?.kind === 'activate';
  const next = book.revision?.edition;
  const current = active && next ? next : book.baseline;
  return { current, next, active, status, last } as const;
}

export function sameTopic(topic: Topic, paper: Topic) {
  return (
    topic.population === paper.population &&
    topic.intervention === paper.intervention &&
    topic.outcome === paper.outcome
  );
}

export function impact(book: VersionBook, paper: Incoming) {
  const related = sameTopic(book.topic, paper);
  const prior = book.study.overview.estimate!;
  return {
    related,
    differentControls: prior.comparator !== paper.comparator,
    differentUnits: prior.unit !== paper.unit,
  };
}

// A match creates a review task. Only the bound example has prepared editorial text.
export function receivePaper(book: VersionBook, copy: Copy, at: string): VersionBook {
  const paper = jin2026;
  const scope = impact(book, paper);
  if (
    book.revision ||
    book.lang !== copy.lang ||
    book.baseline.papers.some((p) => p.id === paper.source.id) ||
    !scope.related ||
    !scope.differentControls ||
    !scope.differentUnits
  )
    throw new Error('Duplicate or incompatible publication scenario');
  const incoming = structuredClone(paper);
  return {
    ...book,
    revision: {
      paper: incoming,
      edition: {
        ...book.baseline,
        number: book.baseline.number + 1,
        addition: copy.t('cvAddition'),
        papers: [...book.baseline.papers, incoming.source],
      },
    },
    events: [...book.events, { kind: 'receive', at }],
  };
}

// Bind the entire incoming paper, including methods, outcomes and passages.
// A new snapshot or changed paper cannot inherit the earlier checks.
export function reassessmentKey(book: VersionBook) {
  const paper = book.revision?.paper;
  if (!paper || paper.source.id !== jin2026.source.id || !paper.source.passageId)
    throw new Error('Missing bound reassessment paper');
  return JSON.stringify([book.lang, book.snapshot, book.topic, book.baseline.number, paper]);
}

export function reviewFindings(book: VersionBook) {
  const plan = book.reassessment;
  if (!plan || plan.key !== reassessmentKey(book))
    throw new Error('Mismatched reassessment snapshot');
  const notes: Partial<Record<Check, string>> = {};
  for (const entry of plan.log) {
    if (entry.action === 'check') notes[entry.target] = entry.note;
  }
  return notes;
}

export type ReviewChoice = {
  kind: 'approve' | 'defer';
  reason: string;
  checked: boolean;
  inspected: boolean;
};
export function canDecide(book: VersionBook, choice: ReviewChoice) {
  const { status } = versionState(book);
  if (book.reassessment) {
    const { methods, pain, fatigue } = reviewFindings(book);
    if (!methods || !pain || !fatigue) return false;
  }
  return (
    !!book.revision &&
    (status === 'receive' || status === 'defer') &&
    !!choice.reason.trim() &&
    (choice.kind === 'defer' || (choice.inspected && choice.checked))
  );
}
export function decideVersion(book: VersionBook, choice: ReviewChoice, at: string): VersionBook {
  if (!canDecide(book, choice)) throw new Error('Incomplete or unavailable revision decision');
  return {
    ...book,
    events: [...book.events, { kind: choice.kind, reason: choice.reason.trim(), at }],
  };
}
export function activateVersion(book: VersionBook, at: string): VersionBook {
  if (!book.revision || versionState(book).status !== 'approve')
    throw new Error('Approval required before changing edition');
  return { ...book, events: [...book.events, { kind: 'activate', at }] };
}
