import type { Corpus, Source } from './model';
import { reportSets } from './reportSets';
import {
  anotherSource,
  compareReadings,
  recordComparison,
  recordLink,
  startDraft,
  type ManualDraft,
  type ManualLink,
  type ManualRevision,
} from './manual';
import { matchContext } from './manualMatching';
import type { ManualProjection } from './manualConsensus';
import en from '../i18n/workbench/en.json';
import fr from '../i18n/workbench/fr.json';

// A bounded teaching example. Bind to specific passages, never a document title or the
// current question in the main workspace. The narrative and table counts are different passages.
const scenario = 'acupuncture-pain-01';
const passages = [
  'PMID-23728665-analysis-2.1',
  'PMID-30787631-abstract-results',
  'PMID-39165909-abstract-conclusion',
];
function resolve(corpus: Corpus) {
  const q = corpus.questions.find((item) => item.key === 'acupuncture');
  if (!q?.reviewMap || !q.brief?.benefitId) return;
  const map = q.reviewMap;
  const ids = [...map.analyses.map((a) => a.assertion), map.overview.assertion];
  const sources: Source[] = [];
  for (const [index, passageId] of passages.entries()) {
    const source = corpus.manualPassages?.find((s) => s.passageId === passageId);
    const finding = q.assertions.find((a) => a.id === ids[index]);
    if (
      !source ||
      source.id !== finding?.source.id ||
      !finding.estimate ||
      finding.estimate.comparator !== 'sham' ||
      finding.estimate.outcome !== 'intensity'
    )
      return;
    sources.push(source);
  }
  const [early, later, overview] = ids.map((id) => q.assertions.find((a) => a.id === id)!);
  const difference = later.estimate!;
  if (
    q.brief.benefitId !== overview.id ||
    early.estimate!.unit !== 'standardDeviations' ||
    early.estimate!.upper < 0 ||
    early.estimate!.lower > 0 ||
    difference.unit !== 'centimetres' ||
    difference.upper >= 0 ||
    overview.estimate?.unit !== 'centimetres' ||
    overview.estimate.value >= 0
  )
    return;
  return { q, brief: q.brief, difference, overview, sources, map };
}

export function hasAcupunctureExample(corpus: Corpus) {
  return !!resolve(corpus);
}

function readings(t: typeof en): ManualLink[] {
  const common = {
    subject: t.acupuncture,
    object: t.intensity,
    exception: '',
  };
  const shared = { population: t.cgPopulation, comparator: t.sham };
  return [
    {
      ...common,
      predicate: t.cgFirst,
      condition: t.cgFirstNote,
      context: { ...shared, kind: 'effect', direction: 'uncertain', time: t.cgMonth, unit: t.cgSD },
    },
    {
      ...common,
      predicate: t.cgSecond,
      condition: t.cgSecondNote,
      context: { ...shared, kind: 'effect', direction: 'lower', time: t.cgEnd, unit: t.cgScale },
    },
    {
      ...common,
      predicate: t.cgThird,
      condition: t.cgThirdNote,
      context: { ...shared, kind: 'relevance', time: t.cgMixed, unit: t.cgScale },
    },
  ];
}

// Use exactly the same identity, revision and comparison operations as a blank draft.
export function acupunctureExample(corpus: Corpus, lang: 'fr' | 'en'): ManualDraft {
  const data = resolve(corpus);
  if (!data) throw new Error('Missing acupuncture example sources');
  const t = lang === 'fr' ? fr : en;
  let draft: ManualDraft = { ...startDraft(), example: scenario, question: t.cgQuestion };
  const at = new Date().toISOString();
  for (const [index, link] of readings(t).entries()) {
    const next = index ? anotherSource(draft, 1) : draft;
    draft = recordLink(
      {
        ...next,
        step: 'relation',
        link,
        passage: { origin: 'library', source: data.sources[index] },
      },
      at,
      'example-author',
    );
  }
  const compare = compareReadings(draft, 1, 2);
  return recordComparison(
    { ...compare, assessment: { ids: [1, 2], kind: 'divergence', reason: t.cgReason } },
    at,
    'example-author',
  );
}

// Only the preset's explicit published scope can use its prepared copy. Local prose is
// inspectable in the graph and never becomes a claim in the practitioner preview.
function sameScope(row: ManualRevision, template: ManualLink) {
  const { link } = row;
  const normalize = (s: string) => s.normalize('NFC').trim().toLowerCase();
  return (
    !link.exception &&
    normalize(link.subject) === normalize(template.subject) &&
    normalize(link.object) === normalize(template.object) &&
    normalize(link.predicate) === normalize(template.predicate) &&
    matchContext(row, { ...row, link: template }).status === 'aligned' &&
    link.context?.direction === template.context?.direction
  );
}

export function acupunctureProjection(group: ManualProjection, corpus?: Corpus) {
  const data = corpus && resolve(corpus);
  if (!data || !group.scope || group.rows.length !== data.sources.length) return;
  const rows: ManualRevision[] = [];
  for (const [index, source] of data.sources.entries()) {
    const row = group.rows.find(
      (r) =>
        r.passage.origin === 'library' &&
        r.passage.source.passageId === source.passageId &&
        r.passage.source.id === source.id,
    );
    if (!row) return;
    rows.push(row);
    if (![fr, en].some((t) => sameScope(row, readings(t)[index]))) return;
  }
  const [first, second, third] = rows;
  const effects = [first.id, second.id].sort((a, b) => a - b);
  const assessment = group.assessments.find(
    (a) => a.ids[0] === effects[0] && a.ids[1] === effects[1],
  );
  const stale = group.assessments.find((a) => a.stale);
  const barrier = stale
    ? 'cgStale'
    : group.assessments.some((a) => a.kind === 'contradiction')
      ? 'cgContradiction'
      : !assessment
        ? 'cgPending'
        : assessment.kind !== 'divergence'
          ? 'cgAssessment'
          : undefined;
  return {
    ...data,
    first,
    second,
    third,
    assessment,
    barrier,
    revisit: stale?.ids ?? (barrier === 'cgPending' ? ([first.id, second.id] as const) : undefined),
    shared: reportSets(data.map)[1].reports,
  };
}
export type AcupunctureProjection = NonNullable<ReturnType<typeof acupunctureProjection>>;
