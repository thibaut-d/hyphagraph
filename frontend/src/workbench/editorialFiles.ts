import type { Corpus, EvidenceScope, Question, Revision } from './model';
import { currentLinks, type ManualDraft } from './manual';
import { reviewRows, unresolved } from './reviewCase';

export type Lane = 'contribute' | 'review';
export type QueueCounts = Record<Lane, number>;

export interface ReviewFile {
  key: string;
  question: Question;
  scope: EvidenceScope;
  started: boolean;
  revealed: boolean;
  checked: string[];
  events: Revision[];
  cursor?: string;
}

export function reviewFile(corpus: Corpus, question: Question, scope: EvidenceScope): ReviewFile {
  // The introductory exercise spans both referral and screening.
  const intro = corpus.pairs.some((pair) => question.assertions.some((a) => a.id === pair.id));
  const id = question.draftReview
    ? question.key + '/' + question.draftReview.id
    : intro
      ? 'intro-exercise'
      : question.key;
  return {
    key: [question.series?.snapshot ?? corpus.snapshot, corpus.policyVersion, scope, id].join('/'),
    question,
    scope,
    started: false,
    revealed: false,
    checked: [],
    events: [],
  };
}

// Personal reading notes can exist before a comparison has even started.
// Never derive a checklist cursor from the comparison events or machine draft.
export function checklistProgress(file: ReviewFile) {
  const brief = file.question.brief;
  if (!brief?.checks.length) return;
  const next = brief.checks.find((key) => !file.checked.includes(key));
  return { brief, count: file.checked.length, total: brief.checks.length, next };
}

export function reviewProgress(file: ReviewFile) {
  const { question, scope, events, cursor } = file;
  // Do not even derive counts or a suggested finding for a sealed reading.
  if (!file.revealed || !question.draftReview) return;
  const groups = reviewRows(question, question.draftReview, scope);
  const rows = [...groups.differences, ...groups.omissions, ...groups.agreements];
  const pending = rows.filter((row) => unresolved(events, row.item));
  const next = pending.find((row) => row.item.id === cursor) ?? pending[0];
  return { total: rows.length, pending: pending.length, next };
}

export function contributionProgress(draft: ManualDraft) {
  const links = currentLinks(draft);
  const source =
    draft.passage ??
    links.find((link) => link.id === draft.selected)?.passage ??
    links[links.length - 1]?.passage;
  return {
    count: links.length,
    citation: source?.origin === 'library' ? source.source.publication?.issuer : source?.reference,
  };
}
