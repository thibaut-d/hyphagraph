import type { Corpus, Source } from './model';
import { reviewSnapshot } from './contributionReview';
import type { useCopy } from './useCopy';

const paper = 'https://www.clinexprheumatol.org/article.asp?a=22221';
const source = {
  id: 'PMID-40314996',
  passageId: 'PMID-40314996-table-II-week-8',
  page: 1066,
  citation: 'Li et al. (2025)',
  publication: {
    type: 'paper',
    issuer: 'Clinical and Experimental Rheumatology',
    authors: 'Li et al.',
    title:
      'Warm acupuncture for fibromyalgia with increased cold sensitivity: a cross-over randomised controlled trial',
    year: 2025,
    jurisdiction: null,
  },
  language: 'en',
  url: paper + '#page=5',
  excerpt: 'Week 8 2.31 (1.11, 3.51) 0.83 (-0.36, 2.03) 1.48 (0.28, 2.67) 0.019',
} satisfies Source;

// Table II reports paired improvement contrasts. A single cohort contributes both
// periods and endpoints. These are not parallel arms or sham-controlled estimates.
export const li2025 = {
  source,
  methods: paper + '#page=3',
  limits: paper + '#page=7',
  population: 'srPopulation',
  intervention: 'srWarm',
  comparator: 'srObservation',
  randomized: 38,
  paired: 34,
  weeks: 8,
  outcomes: [
    {
      id: 'cold',
      label: 'srCold',
      role: 'srPrimary',
      unit: 'srCm',
      treatment: 2.31,
      observation: 0.83,
      difference: 1.48,
      lower: 0.28,
      upper: 2.67,
    },
    {
      id: 'pain',
      label: 'srPain',
      role: 'srSecondary',
      unit: 'srPoints',
      treatment: 2.51,
      observation: 0.58,
      difference: 1.93,
      lower: 0.75,
      upper: 3.11,
    },
  ],
} as const;

type Instructions = { graph: string; card: string };
type Revision = { branch: typeof li2025; note: string };
type Entry = { at: string } & (
  | { action: 'request'; actor: 'review'; instructions: Instructions }
  | { action: 'submit'; actor: 'contribute'; revision: Revision }
  | { action: 'approveGraph' | 'approveCard'; actor: 'review'; reason: string }
);
export type ScopeFile = ReturnType<typeof reviewSnapshot> & {
  incoming: typeof li2025;
  instructions: Instructions;
  draft: { branch?: typeof li2025; note: string };
  history: Entry[];
};

export function startScope(
  corpus: Corpus,
  copy: ReturnType<typeof useCopy>,
  at: string,
): ScopeFile {
  return {
    ...reviewSnapshot(corpus, copy, at),
    incoming: li2025,
    history: [],
    instructions: { graph: copy.t('srGraphHint'), card: copy.t('srCardHint') },
    draft: { note: copy.t('srNote') },
  };
}

export function scopeStatus(file: ScopeFile) {
  const events = file.history.slice().reverse();
  const last = events[0];
  const stage = !last
    ? 'assess'
    : (
        {
          request: 'changes',
          submit: 'submitted',
          approveGraph: 'wording',
          approveCard: 'approved',
        } as const
      )[last.action];
  const lane = stage === 'approved' ? undefined : stage === 'changes' ? 'contribute' : 'review';
  const submitted = events.find((e) => e.action === 'submit')?.revision;
  const request = events.find((e) => e.action === 'request')?.instructions;
  return { stage, lane, submitted, request } as const;
}

export function canRequest(file: ScopeFile) {
  const { lane } = scopeStatus(file);
  return lane === 'review' && !!file.instructions.graph.trim() && !!file.instructions.card.trim();
}

export function requestChanges(file: ScopeFile, at: string): ScopeFile {
  if (!canRequest(file)) throw new Error('Both correction targets are required during review');
  const instructions = {
    graph: file.instructions.graph.trim(),
    card: file.instructions.card.trim(),
  };
  return {
    ...file,
    instructions,
    draft: { note: file.draft.note },
    history: [...file.history, { action: 'request', actor: 'review', instructions, at }],
  };
}

export function canReturn(file: ScopeFile) {
  const { stage, submitted } = scopeStatus(file);
  const note = file.draft.note.trim();
  return (
    stage === 'changes' && file.draft.branch === file.incoming && !!note && note !== submitted?.note
  );
}

export function returnCorrections(file: ScopeFile, at: string): ScopeFile {
  if (!canReturn(file)) throw new Error('Expected the separate branch and revised wording');
  const revision = { branch: file.incoming, note: file.draft.note.trim() };
  return {
    ...file,
    history: [...file.history, { action: 'submit', actor: 'contribute', revision, at }],
  };
}

export function signCorrection(
  file: ScopeFile,
  action: 'approveGraph' | 'approveCard',
  reason: string,
  at: string,
): ScopeFile {
  const { stage } = scopeStatus(file);
  if (!reason.trim() || stage !== (action === 'approveGraph' ? 'submitted' : 'wording'))
    throw new Error('Review the submitted graph before signing its wording');
  return {
    ...file,
    history: [...file.history, { action, actor: 'review', reason: reason.trim(), at }],
  };
}
