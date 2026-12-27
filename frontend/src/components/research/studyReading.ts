import type { InferenceRead } from '../../types/inference';
import { articleLocation } from './readingTrail';
import selections from './studySelections.json';
import suite from './studySelectionsSuite.json';
import suite2 from './studySelectionsSuite2.json';
import suite3 from './studySelectionsSuite3.json';
import suite4 from './studySelectionsSuite4.json';
import suite5 from './studySelectionsSuite5.json';
import suite6 from './studySelectionsSuite6.json';
import suite7 from './studySelectionsSuite7.json';
import suite8 from './studySelectionsSuite8.json';
import suite9 from './studySelectionsSuite9.json';
import suite10 from './studySelectionsSuite10.json';
import suite11 from './studySelectionsSuite11.json';
import suite12 from './studySelectionsSuite12.json';
import suite13 from './studySelectionsSuite13.json';

type Study = (typeof selections.topics)[number];
type Finding = Omit<Study['results'][number], 'i2'> & { i2: number | null };
type Topic = Omit<Study, 'results'> & {
  results: Finding[];
  alerts?: { fr: string; en: string }[];
};
const batches: (Omit<typeof selections, 'topics'> & { topics: Topic[] })[] = [
  selections,
  suite,
  suite2,
  suite3,
  suite4,
  suite5,
  suite6,
  suite7,
  suite8,
  suite9,
  suite10,
  suite11,
  suite12,
  suite13,
];

export function studyTopics() {
  return batches.flatMap(({ topics }) => topics);
}

export function studyFor(slug: string, entity: string) {
  for (const { topics, ...compilation } of batches) {
    const topic = topics.find((item) => item.slug === slug && item.entity === entity);
    if (topic) return { ...topic, compilation };
  }
}

// Display two documented findings only when both still belong to the same reading.
// A URL, matching title or matching paper alone cannot identify a result.
export function studyReading(slug: string, reading: InferenceRead, params: URLSearchParams) {
  const study = studyFor(slug, reading.entity_id);
  if (
    !study ||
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
