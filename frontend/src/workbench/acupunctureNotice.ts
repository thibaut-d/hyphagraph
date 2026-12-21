import {
  currentEdition,
  currentNotice,
  decideCard,
  editCard,
  startCard,
  submitCard,
} from './editorialCard';
import {
  checkRelation,
  decideGraph,
  submitGraph,
  type GraphFile,
  type ReaderNotice,
} from './graphSubmission';
import { recordLink, startDraft } from './manual';
import { isPublished, publishCard } from './publication';
import { manualResearchPassages } from './research';
import { jin2026 } from './cardVersions';
import type { useCopy } from './useCopy';

type Copy = ReturnType<typeof useCopy>;
const zhang = 'PMID-30787631-abstract-results';
export const arayaConclusion = 'PMID-39165909-abstract-conclusion';

function passage(id: string) {
  const source = manualResearchPassages.find((p) => p.passageId === id);
  if (!source) throw new Error('Missing study passage for the notice exercise');
  return source;
}

export function disputedRelation(file: GraphFile) {
  const edition = currentEdition(file);
  if (
    !edition ||
    file.target?.key !== 'acupuncture' ||
    edition.graph.links.some(
      ({ passage: p }) => p.origin === 'library' && p.source.passageId === arayaConclusion,
    )
  )
    return;
  return edition.graph.links.find(
    ({ link, passage: p }) =>
      !link.alternative &&
      p.origin === 'library' &&
      (p.source.passageId === zhang || p.source.passageId === jin2026.source.passageId),
  );
}

export function noticeStudy(file: GraphFile) {
  const notice = currentNotice(file);
  if (notice) return notice.kind === 'warning' ? notice.source : undefined;
  if (isPublished(file) && disputedRelation(file)) return passage(arayaConclusion);
}

export function issueNotice(
  files: GraphFile[],
  file: GraphFile,
  lang: string,
  decision: {
    kind: ReaderNotice['kind'];
    reason: string;
    checked: boolean;
  },
  at: string,
): GraphFile {
  const source = noticeStudy(file);
  const edition = currentEdition(file);
  const previous = currentNotice(file);
  if (
    !files.includes(file) ||
    !edition ||
    !source ||
    !decision.checked ||
    !decision.reason.trim() ||
    file.target?.language !== lang ||
    (previous && decision.kind !== 'suspended')
  ) {
    throw new Error('Invalid, stale or incomplete reader notice');
  }
  const notice: ReaderNotice = {
    actor: 'local-reviewer',
    edition: edition.number,
    kind: decision.kind,
    source: structuredClone(source),
    reason: decision.reason.trim(),
    at,
  };
  return {
    ...file,
    notices: [...(file.notices ?? []), notice],
    alert: previous ? file.alert : { at, edition: edition.number, source: notice.source },
  };
}

// A local training record. Use the same publication and review transitions as the
// manual workflow. Never inject this edition over an existing reading.
export function noticeExample(
  files: GraphFile[],
  id: number,
  question: string,
  copy: Copy,
  at: string,
) {
  const { t, lang } = copy;
  if (files.some((file) => file.id === id)) throw new Error('Duplicate example ID');
  const base = startDraft();
  const draft = recordLink(
    {
      ...base,
      step: 'relation',
      question,
      passage: { origin: 'library', source: passage(zhang) },
      link: {
        ...base.link,
        subject: t('acupuncture'),
        predicate: t('pubEffect'),
        object: t('noticePain'),
        condition: t('noticeControl'),
      },
    },
    at,
    'example-author',
  );
  const sent = submitGraph(
    { id, draft, rounds: [], target: { key: 'acupuncture', question, language: lang } },
    at,
  );
  const graph = decideGraph(
    checkRelation(sent, 1, 1),
    1,
    { kind: 'approved', reason: t('noticeGraphDecision') },
    at,
  );
  const card = submitCard(
    editCard(startCard(graph, lang), {
      answer: t('noticeAnswer'),
      population: t('noticeGroup'),
      benefit: t('noticeBenefit'),
      limits: t('noticeLimits'),
    }),
    at,
  );
  const approved = decideCard(
    card,
    1,
    { kind: 'approve', checked: [1], clear: true, reason: t('noticeTextDecision') },
    at,
  );
  return publishCard([...files, approved], approved, lang, t('noticeInitial'), at);
}
