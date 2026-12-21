import { evidenceFor, type Corpus } from './model';
import { readingFile } from './publication';
import type { GraphFile } from './graphSubmission';
import { reviewSnapshot } from './contributionReview';
import type { useCopy } from './useCopy';

type Copy = ReturnType<typeof useCopy>;
type Action = 'hold' | 'adopt' | 'retain' | 'revise' | 'submit' | 'return' | 'approve';
type Event = {
  action: Action | 'publish';
  actor: 'review' | 'contribute';
  at: string;
  reason: string;
  wording?: string;
  sources: string[];
};

export function startReappraisal(corpus: Corpus, copy: Copy, at: string) {
  const { study, group, card, snapshot, lang } = reviewSnapshot(corpus, copy, at);
  const { map, q, overview } = study;
  const [first, second] = map.analyses.map((a) => evidenceFor(q, a.assertion));
  const evidence = map.overview.interpretation;
  const overall = overview.estimate;
  const previous = second.estimate;
  if (
    !evidence ||
    !overall ||
    !previous ||
    typeof overall.studies === 'number' ||
    !first.estimate ||
    !study.assessment
  )
    throw new Error('Missing historical review evidence');
  const { early, threshold } = evidence;
  // This is a bounded replay, not an automatic decision rule for new evidence.
  // Stop if the source package no longer supports the proposed interpretation.
  if (
    early.interval.unit !== overall.unit ||
    previous.unit !== overall.unit ||
    previous.time !== 'postTreatment' ||
    overall.time !== 'mixedFollowUp' ||
    early.weeks !== 4 ||
    first.estimate.upper < 0 ||
    previous.upper >= 0 ||
    early.interval.lower >= 0 ||
    early.interval.upper < 0 ||
    overall.upper >= 0 ||
    overall.value <= -threshold.value ||
    overall.lower > -threshold.value ||
    overview.certainty !== 'veryLow' ||
    second.certainty !== 'moderate' ||
    overall.studies.text === overall.studies.table
  )
    throw new Error('Review the replay after changing the pain evidence');
  const original = [first.source.id, second.source.id];
  const updated = [...original, overview.source.id];
  return {
    lang,
    snapshot,
    at,
    study,
    group,
    guidance: card.guidance,
    original,
    updated,
    previous,
    overall,
    counts: overall.studies,
    citation: study.sources[2].citation,
    early,
    threshold,
    first: first.estimate,
    oldText: copy.t('raOldText'),
    draft: copy.t('raNewText'),
    history: [] as Event[],
  };
}
type Case = ReturnType<typeof startReappraisal>;
export type OutcomeSummary = Pick<Case, 'early' | 'overall' | 'threshold' | 'citation'>;

export type GuidanceRelease = OutcomeSummary & {
  key: string;
  lang: Case['lang'];
  snapshot: Case['snapshot'];
  at: string;
  number: 2;
  wording: string;
  archived: string;
  note: string;
};
export type Reappraisal = Case & { release?: GuidanceRelease };

export function reappraisalStatus(file: Reappraisal) {
  const sorted = file.history.slice().reverse();
  const last = sorted[0];
  const adopted = sorted.find((e) => e.action === 'adopt');
  const sent = sorted.find((e) => e.action === 'submit');
  const instruction = sorted.find((e) => e.action === 'revise' || e.action === 'return');
  const stage = last
    ? (
        {
          hold: 'held',
          adopt: 'card',
          retain: 'retained',
          revise: 'draft',
          submit: 'returned',
          return: 'draft',
          approve: 'approved',
          publish: 'published',
        } as const
      )[last.action]
    : 'assess';
  const lane =
    stage === 'retained' || stage === 'published'
      ? undefined
      : stage === 'draft'
        ? 'contribute'
        : 'review';
  return {
    stage,
    lane,
    adopted,
    instruction,
    sent,
    last,
    active: adopted ? file.updated : file.original,
  } as const;
}

export type ReappraisalInput = { action: Action; reason: string; checked?: boolean };
export function canDecide(file: Reappraisal, { action, reason, checked }: ReappraisalInput) {
  const { stage, sent } = reappraisalStatus(file);
  if (action === 'submit') {
    const text = file.draft.trim();
    return stage === 'draft' && !!text && text !== file.oldText && text !== sent?.wording;
  }
  if (!reason.trim()) return false;
  switch (action) {
    case 'adopt':
    case 'hold':
      return (stage === 'assess' || stage === 'held') && (action === 'hold' || !!checked);
    case 'retain':
    case 'revise':
      return stage === 'card';
    case 'approve':
    case 'return':
      return stage === 'returned';
  }
}

export function recordReappraisal(
  file: Reappraisal,
  input: ReappraisalInput,
  at: string,
): Reappraisal {
  if (!canDecide(file, input)) throw new Error('Incomplete or out-of-sequence reappraisal');
  const { action } = input;
  const event: Event = {
    action,
    actor: action === 'submit' ? 'contribute' : 'review',
    at,
    reason: input.reason.trim(),
    sources: [...file.updated, file.early.passageId],
    wording:
      action === 'submit'
        ? file.draft.trim()
        : action === 'retain'
          ? file.oldText
          : action === 'approve'
            ? reappraisalStatus(file).sent?.wording
            : undefined,
  };
  return { ...file, history: [...file.history, event] };
}

// A replay cannot displace an independently published edition or a suspension.
// Publish only the approved submission. The private journal is never a reader payload.
export function publishReappraisal(
  file: Reappraisal,
  lang: Case['lang'],
  graphs: GraphFile[],
  note: string,
  confirmed: boolean,
  at: string,
): Reappraisal {
  const { stage, adopted, sent, last } = reappraisalStatus(file);
  const key = file.study.q.key;
  if (
    stage !== 'approved' ||
    file.release ||
    !adopted ||
    !last.wording ||
    last.wording !== sent?.wording ||
    lang !== file.lang ||
    !note.trim() ||
    !confirmed ||
    readingFile(graphs, key, lang)
  )
    throw new Error('Unapproved, incomplete or conflicting local release');
  const { snapshot, oldText, early, overall, threshold, citation } = file;
  const release: GuidanceRelease = structuredClone({
    key,
    lang,
    snapshot,
    at,
    number: 2 as const,
    wording: last.wording,
    archived: oldText,
    note: note.trim(),
    early,
    overall,
    threshold,
    citation,
  });
  return {
    ...file,
    release,
    history: [
      ...file.history,
      {
        actor: 'review',
        action: 'publish',
        at,
        reason: release.note,
        wording: release.wording,
        sources: [...last.sources],
      },
    ],
  };
}
