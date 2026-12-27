import type { InferenceRead } from '../../types/inference';
import { articleLocation } from './readingTrail';
import type selections from './studySelections.json';
import type publicHistory from './studyPublicHistory.json';
import type { GuidanceBatch } from './StudyGuidance';
import { topics, loaders } from 'virtual:study-catalogue';

type Study = (typeof selections.topics)[number];
type Finding = Omit<Study['results'][number], 'i2'> & { i2: number | null };
export type Topic = Omit<Study, 'results'> & {
  results: Finding[];
  alerts?: { fr: string; en: string }[];
};
type Compilation = Omit<typeof selections, 'topics'>;
export type StudyEntry = Pick<Topic, 'slug' | 'entity' | 'question'> & { batch: number };
export type StudyBatch = {
  selection: Compilation & { topics: Topic[] };
  guide: GuidanceBatch;
  history: typeof publicHistory;
};
export type StudyDetail = Topic & {
  compilation: Compilation;
  guidance: GuidanceBatch;
  history: typeof publicHistory;
};

export function studyTopics() {
  return topics;
}

export function studyFor(slug: string, entity: string) {
  return topics.find((item) => item.slug === slug && item.entity === entity);
}

export async function loadStudy(entry: StudyEntry): Promise<StudyDetail> {
  const {
    default: { selection, guide, history },
  } = await loaders[entry.batch]();
  const { topics: members, ...compilation } = selection;
  const found = members.filter((t) => t.slug === entry.slug && t.entity === entry.entity);
  if (
    found.length !== 1 ||
    found[0].results.length !== 2 ||
    found[0].question.fr !== entry.question.fr ||
    found[0].question.en !== entry.question.en ||
    guide.compilationSha256 !== compilation.outputSha256
  )
    throw new Error('Study catalogue mismatch: ' + entry.slug);
  return { ...found[0], compilation, guidance: guide, history };
}

// Display two documented findings only when both still belong to the same reading.
// A URL, matching title or matching paper alone cannot identify a result.
export function studyReading(
  study: StudyDetail | null,
  reading: InferenceRead,
  params: URLSearchParams,
) {
  if (
    !study ||
    study.entity !== reading.entity_id ||
    ['context', 'opposed', 'outcome', 'layer', 'work', 'care', 'published', 'fromReview'].some(
      (key) => params.has(key),
    )
  )
    return null;
  const focus = study.results.findIndex(
    (r) => r.claim === params.get('claim') && r.relation === params.get('relation'),
  );
  if (focus < 0 && (params.has('claim') || params.has('relation'))) return null;
  const rows = Object.values(reading.relations_by_kind).flat();
  const results = [];
  for (const pin of study.results) {
    const matches = rows.filter((r) => r.id === pin.relation);
    const claims = reading.claim_inferences?.filter((c) => c.claim_id === pin.claim);
    if (
      matches.length !== 1 ||
      claims?.length !== 1 ||
      !claims[0].relation_ids.includes(pin.relation)
    )
      return { stale: true } as const;
    const row = matches[0];
    const location = articleLocation(row);
    if (
      row.status !== 'confirmed' ||
      !row.created_with_llm ||
      row.source_id !== pin.source ||
      row.direction !== pin.direction ||
      !location ||
      location.ref.relation_revision_id !== pin.revision ||
      location.ref.source_revision_id !== pin.sourceRevision ||
      location.ref.pmcid !== pin.pmcid ||
      location.ref.pmid !== pin.pmid ||
      location.block !== pin.block ||
      location.position !== pin.position ||
      (location.column ?? null) !== pin.column ||
      location.document_sha256 !== pin.document ||
      location.excerpt_sha256 !== pin.excerpt
    )
      return { stale: true } as const;
    results.push({ pin, location, row, claim: claims[0] });
  }
  return { stale: false, study, results, focus } as const;
}

export type StudyReading = ReturnType<typeof studyReading>;

// A limitation may also serve as the alert for this question. Preserve the
// alert in the data and on the graph while showing its wording only once.
export function studyNotices(study: Topic, lang: 'fr' | 'en') {
  return Array.from(
    new Set([study.limits[lang], ...(study.alerts ?? []).map((alert) => alert[lang])]),
  );
}

// A correction belongs to an article, never to every study on the same condition.
const corrections = [
  { slug: 'fibromyalgia', article: '31534469', pmid: '42577540', label: 'study.correction' },
  { slug: 'galcanezumab', article: '32006159', pmid: '33555421', label: 'study.correctionZhao' },
];

export function studyFlags(study: Extract<StudyReading, { stale: false }>['study']) {
  const retracted = study.slug === 'chronic-low-back-pain';
  const correction = corrections.find(
    ({ slug, article }) => study.slug === slug && study.results.some((pin) => pin.pmid === article),
  );
  const flagged = !!correction || study.slug === 'ankylosing-spondylitis' || !!study.alerts?.length;
  return { retracted, correction, flagged };
}
