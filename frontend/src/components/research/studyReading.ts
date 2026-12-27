import type { InferenceRead } from '../../types/inference';
import { articleLocation, transcriptionReference, type PassageSource } from './readingTrail';
import type selections from './studySelections.json';
import type publicHistory from './studyPublicHistory.json';
import type { GuidanceBatch } from './StudyGuidance';
import { topics, loaders } from 'virtual:study-catalogue';

type Study = (typeof selections.topics)[number];
export type AnchorOrigin = 'snapshot' | 'local_jats_numeric_match';
type Finding = Omit<Study['results'][number], 'i2'> & {
  i2: number | null;
  anchorOrigin?: AnchorOrigin;
  contextKind?: 'row' | 'paragraph';
  contextStart?: number;
  contextLength?: number;
};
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

// The server hashes JSON strings, not bare text. Hash only this pair's
// proposed excerpts, once per reading even when changing graph branches.
export async function excerptDigests(study: StudyDetail, reading: InferenceRead) {
  const wanted = new Set(
    study.results
      .filter((p) => p.anchorOrigin === 'local_jats_numeric_match')
      .map((p) => p.relation),
  );
  const texts = new Set<string>();
  for (const rows of Object.values(reading.relations_by_kind)) {
    for (const row of rows) {
      if (!wanted.has(row.id)) continue;
      const text = row.transcription_ref?.article_candidate?.excerpt;
      if (typeof text === 'string' && text.trim() && Array.from(text).length <= 400)
        texts.add(text);
    }
  }
  const digests = new Map<string, string>();
  await Promise.all(
    [...texts].map(async (text) => {
      const bytes = new TextEncoder().encode(JSON.stringify(text));
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      digests.set(
        text,
        Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join(''),
      );
    }),
  );
  return digests;
}

// A numeric match may only be shown with its own JATS candidate. Neither
// the candidate nor a link to PMC is a replacement for a missing quotation.
function candidateLocation(
  row: PassageSource,
  pin: Finding,
  digests?: ReadonlyMap<string, string>,
) {
  const ref = transcriptionReference(row);
  const a = ref?.article_candidate;
  const { contextStart, contextLength } = pin;
  if (
    !ref?.pmcid ||
    ref.ambiguous ||
    ref.article != null ||
    !a ||
    a.status !== 'candidate' ||
    a.human_reviewed !== false ||
    typeof a.model !== 'string' ||
    !a.model.trim() ||
    typeof a.checked_on !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(a.checked_on) ||
    !Number.isFinite(Date.parse(a.checked_on)) ||
    new Date(a.checked_on).toISOString().slice(0, 10) !== a.checked_on ||
    (a.kind !== 'row' && a.kind !== 'paragraph') ||
    a.kind !== pin.contextKind ||
    a.column !== null ||
    'note_start' in a ||
    (a.label != null && typeof a.label !== 'string') ||
    (a.preceding_label != null && typeof a.preceding_label !== 'string') ||
    !/^[A-Za-z0-9._:-]+$/.test(a.block) ||
    !Number.isSafeInteger(a.position) ||
    a.position < 1 ||
    ![a.document_sha256, a.context_sha256, a.excerpt_sha256].every(
      (hash) => typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash),
    ) ||
    typeof a.excerpt !== 'string' ||
    !a.excerpt.trim() ||
    a.length > 400 ||
    Array.from(a.excerpt).length !== a.length ||
    a.context_sha256 !== pin.excerpt ||
    digests?.get(a.excerpt) !== a.excerpt_sha256 ||
    contextStart === undefined ||
    contextLength === undefined ||
    !Number.isSafeInteger(contextStart) ||
    contextStart < 0 ||
    !Number.isSafeInteger(contextLength) ||
    contextLength <= 0 ||
    !Number.isSafeInteger(contextStart + contextLength) ||
    !Number.isSafeInteger(a.start) ||
    a.start < contextStart ||
    a.start + a.length > contextStart + contextLength ||
    (a.length === contextLength && a.excerpt_sha256 !== a.context_sha256)
  )
    return;
  return { ...a, ref, url: ref.url + '#' + a.block };
}

export type StudyLocation = NonNullable<
  ReturnType<typeof articleLocation> | ReturnType<typeof candidateLocation>
>;

// Display two documented findings only when both still belong to the same reading.
// A URL, matching title or matching paper alone cannot identify a result.
export function studyReading(
  study: StudyDetail | null,
  reading: InferenceRead,
  params: URLSearchParams,
  digests?: ReadonlyMap<string, string>,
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
    // The initial locator is only metadata. A candidate in the catalogue
    // cannot supply a missing article or replace the live provenance checks.
    const numeric = pin.anchorOrigin === 'local_jats_numeric_match';
    const ref = row.transcription_ref;
    if (!ref?.article && !ref?.article_candidate)
      return { stale: true, missingPassage: true } as const;
    const location = numeric ? candidateLocation(row, pin, digests) : articleLocation(row);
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
      (!numeric && location.excerpt_sha256 !== pin.excerpt)
    )
      return { stale: true } as const;
    results.push({ pin, location, row, claim: claims[0] });
  }
  return { stale: false, study, results, focus } as const;
}

export type StudyReading =
  | ReturnType<typeof studyReading>
  | { stale: true; verificationFailed: true };

// A limitation may also serve as the alert for this question. Preserve the
// alert in the data and on the graph while showing its wording only once.
export function studyNotices(study: Topic, lang: 'fr' | 'en') {
  const limit = study.limits[lang];
  const alerts = new Set(study.alerts?.map((alert) => alert[lang]));
  alerts.delete(limit);
  // The numeric locator warning may append a sentence to the entire
  // limitation. Keep that warning verbatim instead of repeating its prefix.
  const extended = [...alerts].find((text) => text.startsWith(limit + ' '));
  if (extended) alerts.delete(extended);
  return [extended ?? limit, ...alerts];
}

// A correction belongs to an article, never to every study on the same condition.
const corrections = [
  { slug: 'fibromyalgia', article: '31534469', pmid: '42577540', label: 'study.correction' },
  { slug: 'galcanezumab', article: '32006159', pmid: '33555421', label: 'study.correctionZhao' },
];

// PMID 23328343 is the retracted trial. These are reviews that cite it.
// Only the original two figures establish weights for the selected results.
const trialReferences = [
  {
    subjects: ['mbr-work-conditioning', 'mbr-behavioral', 'mbr-education'],
    pmid: '38068539',
    pmcid: 'PMC10707228',
    note: 'monticoneIncluded',
  },
  {
    subjects: ['adapted-physical-exercise', 'multidisciplinary-treatment'],
    pmid: '38773302',
    pmcid: 'PMC11109223',
    note: 'monticoneTable1',
  },
  {
    subjects: ['active-physical-therapy'],
    pmid: '41042338',
    pmcid: 'PMC12494532',
    note: 'monticoneTable2',
  },
] as const;

export function studyFlags(study: Extract<StudyReading, { stale: false }>['study']) {
  const retracted =
    study.slug === 'chronic-low-back-pain' &&
    study.results.length === 2 &&
    ['35345623', '35010319'].every((pmid) => study.results.some((pin) => pin.pmid === pmid));
  const trialNote = trialReferences.find(
    ({ subjects, pmid, pmcid }) =>
      subjects.some((slug) => slug === study.slug) &&
      study.results.length === 2 &&
      study.results.every((pin) => pin.pmid === pmid && pin.pmcid === pmcid),
  )?.note;
  const correction = corrections.find(
    ({ slug, article }) => study.slug === slug && study.results.some((pin) => pin.pmid === article),
  );
  const flagged =
    !!trialNote || !!correction || study.slug === 'ankylosing-spondylitis' || !!study.alerts?.length;
  return { retracted, trialNote, correction, flagged };
}
