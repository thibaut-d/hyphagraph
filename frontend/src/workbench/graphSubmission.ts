import type { EditorialFile } from './editorialCard';
import type { Destination, PublishedEdition } from './publication';
import type { Source } from './model';
import {
  beginLink,
  currentComparisons,
  currentLinks,
  type ManualDraft,
  type ManualRevision,
} from './manual';

export type GraphDecision =
  | { kind: 'changes'; relation: number; reason: string }
  | { kind: 'approved'; reason: string };

export interface Submission {
  number: number;
  question: string;
  links: ManualRevision[];
  comparisons: ReturnType<typeof currentComparisons>;
  submittedAt: string;
  actor: 'local-contributor';
  decision?: GraphDecision & { at: string; actor: 'local-reviewer'; checked: number[] };
}

export interface ReaderNotice {
  edition: number;
  kind: 'warning' | 'suspended';
  source: Source;
  reason: string;
  actor: 'local-reviewer';
  at: string;
}

export interface GraphFile {
  id: number;
  draft: ManualDraft;
  rounds: Submission[];
  checked?: number[];
  edition?: EditorialFile;
  target?: Destination;
  publications?: PublishedEdition[];
  notices?: ReaderNotice[];
  alert?: { at: string; edition: number; source: Source };
}

export function latestSubmission(file: GraphFile): Submission | undefined {
  return file.rounds[file.rounds.length - 1];
}

export function graphLocked(file: GraphFile) {
  const last = latestSubmission(file);
  return !!last && last.decision?.kind !== 'changes';
}

export function requestedChange(file: GraphFile) {
  const decision = latestSubmission(file)?.decision;
  return decision?.kind === 'changes' ? decision : undefined;
}

export function relationChanged(previous: ManualRevision, current: ManualRevision) {
  return (
    JSON.stringify([previous.link, previous.passage]) !==
    JSON.stringify([current.link, current.passage])
  );
}

export function corrected(file: GraphFile) {
  const target = requestedChange(file)?.relation;
  const before = latestSubmission(file)?.links.find((r) => r.id === target);
  const after = currentLinks(file.draft).find((r) => r.id === target);
  return !!before && !!after && after.version > before.version && relationChanged(before, after);
}

export function resumeGraph(file: GraphFile): ManualDraft {
  if (graphLocked(file)) throw new Error('Submitted graphs are read-only');
  const target = requestedChange(file)?.relation;
  const { draft } = file;
  if (!target || draft.step !== 'graph' || corrected(file)) return draft;
  const link = currentLinks(draft).find((r) => r.id === target);
  if (!link) throw new Error('Missing requested relationship');
  return beginLink({ ...draft, selected: target }, link);
}

export function canSubmit(file: GraphFile) {
  return (
    file.draft.step === 'graph' &&
    file.draft.revisions.length > 0 &&
    !graphLocked(file) &&
    (!file.rounds.length || corrected(file)) &&
    !currentComparisons(file.draft).some((item) => item.stale)
  );
}

// Copy recorded graph data only. Private form values, scratch passages and unrelated
// edition decisions must never become part of the reader's dossier.
export function submitGraph(file: GraphFile, at: string): GraphFile {
  if (!canSubmit(file)) throw new Error('Graph is not ready for submission');
  const { draft, rounds } = file;
  const snapshot = snapshotGraph(draft, rounds.length + 1, at);
  return { ...file, rounds: [...rounds, snapshot], checked: [] };
}

export function snapshotGraph(draft: ManualDraft, number: number, at: string): Submission {
  return structuredClone({
    number,
    question: draft.question,
    links: currentLinks(draft),
    comparisons: currentComparisons(draft),
    submittedAt: at,
    actor: 'local-contributor' as const,
  });
}

export function reviewedAll(submission: Submission, checked: number[]) {
  return submission.links.length > 0 && submission.links.every((r) => checked.includes(r.id));
}

export function checkRelation(file: GraphFile, number: number, id: number): GraphFile {
  const last = latestSubmission(file);
  if (
    !last ||
    number !== last.number ||
    last.decision ||
    !last.links.some((link) => link.id === id)
  )
    throw new Error('Invalid graph verification');
  const ids = file.checked ?? [];
  return { ...file, checked: ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id] };
}

export function decideGraph(
  file: GraphFile,
  number: number,
  decision: GraphDecision,
  at: string,
): GraphFile {
  const last = latestSubmission(file);
  if (!last || number !== last.number || last.decision)
    throw new Error('Stale or closed graph submission');
  if (!decision.reason.trim()) throw new Error('A reason is required');
  if (decision.kind === 'changes' && !last.links.some((r) => r.id === decision.relation))
    throw new Error('Unknown relationship');
  if (
    decision.kind === 'approved' &&
    (!reviewedAll(last, file.checked ?? []) || last.comparisons.some((c) => c.stale))
  )
    throw new Error('Incomplete graph review');
  const decided: Submission = {
    ...last,
    decision: {
      ...decision,
      checked: [...(file.checked ?? [])],
      reason: decision.reason.trim(),
      at,
      actor: 'local-reviewer',
    },
  };
  return { ...file, rounds: [...file.rounds.slice(0, -1), decided] };
}
