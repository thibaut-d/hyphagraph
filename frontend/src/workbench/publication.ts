import {
  approvedGraph,
  submittedCard,
  currentEdition,
  currentNotice,
  updatedWording,
  type EditorialFile,
} from './editorialCard';
import { latestSubmission, type GraphFile, type Submission } from './graphSubmission';

export type Destination = { key: string; language: EditorialFile['language']; question: string };
export type PublishedEdition = {
  number: number;
  at: string;
  actor: 'local-reviewer';
  reason: string;
  graph: Submission;
  editorial: EditorialFile;
};

export function readingFile(files: GraphFile[], key: string, language: string) {
  return files.find(
    (f) => f.target?.key === key && f.target.language === language && currentEdition(f),
  );
}

export function isPublished(file: GraphFile) {
  const current = currentEdition(file);
  return !!current && current.graph.number === latestSubmission(file)?.number;
}

// Only an explicitly published replacement closes the preceding edition's notice.
export function resolvedNotice(file: GraphFile, edition: PublishedEdition) {
  const previous = file.notices?.filter((n) => n.edition === edition.number - 1);
  if (!previous?.length) return;
  return previous.some((n) => n.kind === 'suspended') ? 'noticeRestored' : 'noticeClosed';
}

export function publicationBlock(files: GraphFile[], file: GraphFile, language: string) {
  const { target, edition } = file;
  const graph = latestSubmission(file);
  if (!target || !graph || target.question !== graph.question) return 'pubUnbound';
  if (target.language !== language || edition?.language !== target.language) return 'pubLanguage';
  const active = readingFile(files, target.key, language);
  if (active && active.id !== file.id) return 'pubConflict';
  const entry = submittedCard(file);
  const current = currentEdition(file);
  const notice = currentNotice(file);
  if (
    notice &&
    !graph.links.some(
      ({ passage }) =>
        passage.origin === 'library' && passage.source.passageId === notice.source.passageId,
    )
  )
    return 'noticeMissing';
  if (
    graph.decision?.kind !== 'approved' ||
    graph.number !== edition.graphNumber ||
    entry?.decision?.kind !== 'approve' ||
    (current && (graph.number <= current.graph.number || !updatedWording(file, entry.text)))
  )
    return 'pubNotReady';
}

// Publication is a separate, explicit local action. Recheck the latest dossier and both
// approvals so an older confirmation cannot overwrite a different edition.
export function publishCard(
  files: GraphFile[],
  file: GraphFile,
  language: string,
  reason: string,
  at: string,
): GraphFile {
  if (
    !files.includes(file) ||
    !reason.trim() ||
    publicationBlock(files, file, language) ||
    !file.edition
  )
    throw new Error('Unapproved, stale or conflicting publication');
  const publications = file.publications ?? [];
  const edition: PublishedEdition = structuredClone({
    number: publications.length + 1,
    at,
    actor: 'local-reviewer' as const,
    reason: reason.trim(),
    graph: approvedGraph(file),
    editorial: file.edition,
  });
  return { ...file, publications: [...publications, edition] };
}
