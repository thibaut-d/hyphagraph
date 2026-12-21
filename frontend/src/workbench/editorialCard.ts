import { latestSubmission, type GraphFile } from './graphSubmission';
import type { PublishedEdition } from './publication';

export const cardFields = ['answer', 'population', 'benefit', 'limits'] as const;
export type CardText = Record<(typeof cardFields)[number], string>;
export type EditorialReview = {
  kind: 'return' | 'approve';
  checked: number[];
  clear: boolean;
  reason: string;
};

type CardSubmission = {
  number: number;
  text: CardText;
  at: string;
  actor: 'local-contributor';
  decision?: EditorialReview & { at: string; actor: 'local-reviewer' };
};

export interface EditorialFile {
  graphNumber: number;
  language: 'en' | 'fr';
  draft: CardText;
  submissions: CardSubmission[];
}

// Resolve evidence from the published snapshot, even during another graph review.
export function releasedCard(edition: PublishedEdition) {
  const { submissions } = edition.editorial;
  return submissions[submissions.length - 1];
}

export function currentEdition(file: GraphFile) {
  const list = file.publications;
  return list?.[list.length - 1];
}

export function currentNotice(file: GraphFile) {
  const notice = file.notices?.[file.notices.length - 1];
  return notice?.edition === currentEdition(file)?.number ? notice : undefined;
}

export function updatedWording(file: GraphFile, text: CardText) {
  const published = currentEdition(file);
  if (!published) return true;
  const fields = changesSince(published, text);
  return currentNotice(file)
    ? fields.includes('answer') && fields.includes('benefit')
    : fields.length > 0;
}

export function changesSince(current: PublishedEdition, next: CardText) {
  const previous = releasedCard(current).text;
  return cardFields.filter((key) => previous[key] !== next[key].trim());
}

export function approvedGraph(file: GraphFile) {
  const graph = latestSubmission(file);
  if (
    !graph ||
    graph.decision?.kind !== 'approved' ||
    !graph.links.length ||
    (file.edition && file.edition.graphNumber !== graph.number)
  )
    throw new Error('Expected the approved graph for this card');
  return graph;
}

export function submittedCard(file: GraphFile): CardSubmission | undefined {
  const entries = file.edition?.submissions;
  return entries?.[entries.length - 1];
}

export function mayWrite(file: GraphFile) {
  const last = submittedCard(file);
  return (
    latestSubmission(file)?.decision?.kind === 'approved' &&
    (!last || last.decision?.kind === 'return')
  );
}

export function startCard(file: GraphFile, language: EditorialFile['language']): GraphFile {
  const graph = approvedGraph(file);
  if (file.edition) return file;
  const published = currentEdition(file);
  return {
    ...file,
    edition: {
      graphNumber: graph.number,
      language: file.target?.language ?? language,
      draft: published
        ? { ...releasedCard(published).text }
        : { answer: '', population: '', benefit: '', limits: '' },
      submissions: [],
    },
  };
}

export function editCard(file: GraphFile, draft: CardText): GraphFile {
  approvedGraph(file);
  if (!file.edition || !mayWrite(file)) throw new Error('Card is not editable');
  return { ...file, edition: { ...file.edition, draft: { ...draft } } };
}

export function readyToSubmit(file: GraphFile) {
  const text = file.edition?.draft;
  const last = submittedCard(file);
  return (
    !!text &&
    mayWrite(file) &&
    cardFields.every((key) => text[key].trim()) &&
    updatedWording(file, text) &&
    (!last || cardFields.some((key) => text[key].trim() !== last.text[key]))
  );
}

// The approved graph is immutable. Its submission number resolves all linked evidence,
// including comparisons, without copying private notes or the manual working draft.
export function submitCard(file: GraphFile, at: string): GraphFile {
  approvedGraph(file);
  const edition = file.edition;
  if (!edition || !readyToSubmit(file)) throw new Error('Incomplete or unchanged card');
  const text = { ...edition.draft };
  for (const key of cardFields) text[key] = text[key].trim();
  const entry: CardSubmission = {
    number: edition.submissions.length + 1,
    text,
    at,
    actor: 'local-contributor',
  };
  return { ...file, edition: { ...edition, submissions: [...edition.submissions, entry] } };
}

export function canDecideCard(file: GraphFile, review: EditorialReview) {
  const graph = approvedGraph(file);
  const entry = submittedCard(file);
  const ids = new Set(review.checked);
  if (
    !entry ||
    entry.decision ||
    !review.reason.trim() ||
    ids.size !== review.checked.length ||
    review.checked.some((id) => !graph.links.some((r) => r.id === id))
  )
    return false;
  return review.kind === 'return' || (review.clear && graph.links.every((r) => ids.has(r.id)));
}

export function decideCard(
  file: GraphFile,
  number: number,
  review: EditorialReview,
  at: string,
): GraphFile {
  const edition = file.edition;
  const entry = submittedCard(file);
  if (!edition || !entry || entry.number !== number || !canDecideCard(file, review))
    throw new Error('Incomplete or stale editorial review');
  const reviewed: CardSubmission = {
    ...entry,
    decision: {
      ...review,
      checked: [...review.checked],
      reason: review.reason.trim(),
      at,
      actor: 'local-reviewer',
    },
  };
  return {
    ...file,
    edition: { ...edition, submissions: [...edition.submissions.slice(0, -1), reviewed] },
  };
}
