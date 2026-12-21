import type { Corpus, ReportRoster, ReviewMap } from './model';
import { reportCoverage } from './reportSets';
import { startVersions } from './cardVersions';
import { publishedBenefit } from './evidence';
import type { useCopy } from './useCopy';

type Copy = ReturnType<typeof useCopy>;

// Only memberships at this outcome and horizon are comparable. Never sum people,
// infer trial identity or reuse publication counts as synthesis weights.
export function incomingCoverage(map: ReviewMap) {
  const incoming = map.overlapRoster;
  if (!incoming?.review || incoming.review.assessedBy !== map.overview.assertion)
    throw new Error('Missing analysis or overview link');
  const columns: ReportRoster[] = [...map.analyses, incoming];
  const { articles } = reportCoverage(columns);
  type Paper = (typeof articles)[number];
  const added: (Paper & { row: ReportRoster['rows'][number] })[] = [];
  const repeated: Paper[] = [];
  const absent: Paper[] = [];
  for (const paper of articles) {
    const occurrence = paper.occurrences.find((o) => o.roster === incoming);
    if (!occurrence) absent.push(paper);
    else if (paper.occurrences.length === 1) added.push({ ...paper, row: occurrence.row });
    else repeated.push(paper);
  }
  const different = repeated.filter((p) => p.varies);
  const additionalByColumn = map.analyses.map((roster) => ({
    roster,
    additional: [...added, ...repeated].filter(
      (p) => !p.occurrences.some((o) => o.roster === roster),
    ),
  }));
  return {
    incoming,
    review: incoming.review,
    columns,
    added,
    repeated,
    different,
    absent,
    additionalByColumn,
  };
}

export type ReviewStep = 'graph' | 'card' | 'approved';
type Entry = { actor: 'local-reviewer'; at: string } & (
  | { action: 'inspect'; key: string }
  | { action: 'context' | 'approve' | 'defer'; reason: string; step: 'graph' | 'card' }
);
export function reviewSnapshot(corpus: Corpus, copy: Copy, at: string) {
  const { group, study, snapshot, lang } = startVersions(corpus, copy);
  const { brief, q } = study;
  const { takeaway, benefit, limit } = publishedBenefit(q, brief, copy);
  if (!brief.guidance) throw new Error('Missing guidance for this review');
  return {
    snapshot,
    lang,
    group,
    study,
    at,
    card: {
      guidance: brief.guidance,
      position: copy.t(brief.position),
      scope: copy.t(brief.scope),
      takeaway,
      benefit,
      limit,
      caution: copy.t('ovPractitioner'),
    },
  };
}
export function startContribution(corpus: Corpus, copy: Copy, at: string) {
  const base = reviewSnapshot(corpus, copy, at);
  const { added } = incomingCoverage(base.study.map);
  if (!added.length || added.some((item) => !item.row.detail))
    throw new Error('Incomplete review fixture');
  return { ...base, journal: [] as Entry[] };
}
export type ContributionFile = ReturnType<typeof startContribution>;

export function contributionStatus(file: ContributionFile) {
  const coverage = incomingCoverage(file.study.map);
  const examined = new Set(
    file.journal.flatMap((entry) => (entry.action === 'inspect' ? [entry.key] : [])),
  );
  const pending = coverage.added.filter((item) => !examined.has(item.key));
  const decision = [...file.journal].reverse().find((e) => e.action !== 'inspect');
  const step: ReviewStep = file.journal.some((e) => e.action === 'approve')
    ? 'approved'
    : file.journal.some((e) => e.action === 'context')
      ? 'card'
      : 'graph';
  const holdReason = decision?.action === 'defer' ? decision.reason : undefined;
  return { step, pending, examined, coverage, deferred: !!holdReason, holdReason };
}

export function inspectAddition(file: ContributionFile, key: string, at: string): ContributionFile {
  const { step, pending } = contributionStatus(file);
  if (step !== 'graph' || !pending.some((p) => p.key === key))
    throw new Error('Not a pending paper');
  return {
    ...file,
    journal: [...file.journal, { action: 'inspect', actor: 'local-reviewer', key, at }],
  };
}

export type ReviewInput = {
  action: 'context' | 'approve' | 'defer';
  reason: string;
  checked: boolean;
};
export function canRecordContribution(file: ContributionFile, input: ReviewInput) {
  const { step, pending } = contributionStatus(file);
  if (step === 'approved' || !input.reason.trim()) return false;
  if (input.action === 'defer') return true;
  return (
    input.checked &&
    pending.length === 0 &&
    (input.action === 'context' ? step === 'graph' : step === 'card')
  );
}

export function recordContribution(
  file: ContributionFile,
  input: ReviewInput,
  at: string,
): ContributionFile {
  const { step } = contributionStatus(file);
  if (step === 'approved' || !canRecordContribution(file, input))
    throw new Error('Incomplete or closed contribution review');
  return {
    ...file,
    journal: [
      ...file.journal,
      {
        action: input.action,
        step,
        reason: input.reason.trim(),
        actor: 'local-reviewer',
        at,
      },
    ],
  };
}
