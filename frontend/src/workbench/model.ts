export const readingModes = ['practitioner', 'researcher'] as const;
export type ReadingMode = (typeof readingModes)[number];
export const evidenceScopes = ['allEvidence', 'approvedOnly'] as const;
export type EvidenceScope = (typeof evidenceScopes)[number];
export const readings = ['card', 'path', 'hyper', 'consensus'] as const;
export type Reading = (typeof readings)[number];
export type Decision = 'include' | 'hold' | 'exclude';
export type Direction = 'supports' | 'contradicts' | 'neutral';
export type Label = string; // Locale key supplied by the domain pack.
export type PolicyResult = { status: Decision; reason: Label };
export type Policy = Record<EvidenceScope, PolicyResult>;

export interface Publication {
  authors?: string;
  type: 'carePathway' | 'guideline' | 'metaAnalysis' | 'umbrellaReview' | 'paper' | 'resultTable';
  issuer: string;
  title: string;
  year: number;
  jurisdiction: 'FR' | null;
}
export interface Source {
  id: string;
  passageId?: string;
  continuation?: string;
  branchContext?: string;
  methodsExcerpt?: string;
  publication?: Publication;
  locator?: Label;
  page?: number;
  citation: string;
  url?: string;
  language: 'en' | 'fr';
  columns?: string;
  glossary?: { entries: Term[]; locator: Label; url: string };
  excerpt: string;
}

// Published between-group differences with 95% confidence intervals, no pooling here.
export interface Estimate {
  outcome: Label;
  comparator: Label;
  time: Label;
  unit: 'points100' | 'centimetres' | 'standardDeviations' | 'fiqPoints' | 'riskRatio';
  value: number;
  lower: number;
  upper: number;
  studies:
    | number
    | {
        text: number;
        table: number;
        textUrl: string;
        tableUrl: string;
        textLabel?: Label;
        tableLabel?: Label;
        textCertainty?: Label;
        tableCertainty?: Label;
        plot?: { label: Label; url: string; listed: number; nonEstimable: number };
      };
  participants: number;
  i2?: number;
}
// A paired observation compares two systems within a single reported protocol.
// Neither a confidence interval nor independent replication is implied.
export interface PairedObservation {
  metric: string;
  protocol: Label;
  details: Label;
  values: [number, number];
  dataset: string;
  split?: string;
  hardware?: string;
  batch?: number;
  resolution?: number;
  versions?: [string, string];
  preprocessing?: [string, string];
  origin: 'reported' | 'cited' | 'registry';
}
export interface Measure {
  key: string;
  label: Label;
  unit: Label;
  better: 'lower' | 'higher';
  definition: Label;
  limit: Label;
  digits: number;
  scaleMax?: number;
  ratePerSecond?: boolean;
}
export interface PairedSeries {
  snapshot: string;
  measures: Measure[];
}
export interface Assertion {
  id: string;
  kind: 'recommendation' | 'step' | 'criterion' | 'finding' | 'definition';
  source: Source;
  estimate?: Estimate;
  observation?: PairedObservation;
  statement: Label;
  policy: Policy;
  grade: Label;
  methods: Label;
  certainty: Label;
  review: Label;
  fidelity: Label;
  direction?: Direction;
  weight?: number;
  duplicateOf?: string;
}
export interface Term {
  role: Label;
  name: Label;
}
export interface Report {
  pmid: string;
  author: string;
  year: number;
  result?: Label;
  comparisonNote?: Label;
}
export type PrimaryPaper = Report | { doi: string; author: string; year: number };
export type PublishedInterval = Pick<Estimate, 'value' | 'lower' | 'upper' | 'unit'>;
export interface ReportRoster<R extends PrimaryPaper = PrimaryPaper> {
  author: string;
  year: number;
  locator: Label;
  url: string;
  rows: {
    report: R;
    intervention: number;
    control: number;
    detail?: { contrast: Label; table: string; interval: PublishedInterval };
  }[];
}
export interface Analysis extends ReportRoster<Report> {
  assertion: string;
}
export interface OutcomeGroup {
  label: Label;
  headline: Label;
  rationale: Label;
  note: Label;
  findings: string[];
}
// A read-only check on two existing analyses and one unincorporated extraction.
// Only short, public abstract fragments are copied. The source keys identify the
// checked revisions, never an additional vote in the graph.
export interface SourceSample {
  pair: [AbstractReading, AbstractReading];
  shared: Report;
  held: Report & {
    revision: string;
    relation: string;
    excerpt: string;
    assertion: string;
    gap: Label;
    check: Label;
    locator: Label;
    url: string;
  };
}
interface AbstractReading {
  assertion: string;
  sourceId: string;
  revision: string;
  excerpt: string;
}

export interface ReviewMap {
  sample?: SourceSample;
  groups: OutcomeGroup[];
  // Bibliographic membership without verified arm counts.
  bibliography: Partial<Record<string, Report[]>>;
  context: Term[];
  analyses: [Analysis, Analysis];
  // An inspection candidate, outside the assertion and export sets.
  overlapRoster?: ReportRoster & {
    review?: { interval: PublishedInterval; i2: number; assessedBy: string };
  };
  overview: {
    assertion: string;
    url: string;
    locator: Label;
    // A subgroup and interpretation threshold from the same publication, never independent votes.
    interpretation?: {
      early: { passageId: string; interval: PublishedInterval; weeks: number; url: string };
      threshold: { value: number; url: string };
    };
  };
}
export interface Branch {
  term: Term;
  /** A published criterion for display only. Never evaluated against a person. */
  criterion?: Label;
  id: string;
  explanation?: { body: Label; citation: Label; url: string };
  detail?: { term: Term; id: string };
}
// Reading aids summarize the source. They are never additional assertions or votes.
export interface Background {
  title: Label;
  terms: { label: Label; heading: Label; body: Label }[];
  citation: Label;
  url: string;
  caseTitle: Label;
  caseDescription: Label;
  treatmentContext: Label;
  conclusion: Label;
  qualification: Label;
  diagram?: { citation: Label; url: string };
  choiceTitle: Label;
}
// Only the listed findings can propose additional text. None can edit guidance.
export interface BriefTarget {
  id: string;
  section: 'benefit' | 'safety' | 'additional';
  example: Label;
  qualifier?: Label;
  context?: { id: string; note: Label };
}
export type BriefText = { text: string; lang: 'en' | 'fr' };
export type BriefChange = { before?: BriefText; after?: BriefText };

// A draft reading of a question, separate from the assertions in its projection.
// Companion reading stays outside the evidence projection and editorial release.
export interface DossierArticle {
  question: Label;
  /** Curated in order of applicability. Additional studies belong in readings. */
  summarySources?: [ComparisonSource] | [ComparisonSource, ComparisonSource];
  subtitle?: Label;
  summary: Label;
  readings: {
    heading: Label;
    text: Label;
    citation: string;
    url: string;
    language: 'en' | 'fr';
    note?: Label;
    rates?: {
      caption: Label;
      columns: [Label, Label, Label];
      rows: [Label, number, number][];
    };
  }[];
}

// Narrative fields retain the original endpoint and time horizon. No common score.
export type DossierOption = DossierArticle & {
  category?: Label;
  name: Label;
  shortName: Label;
  context: Label;
  priorityContext?: Label;
  when: Label;
  benefit: Label;
  limit: Label;
  explore?: { label: Label; back: Label; group: DossierGroup };
} & ({ access: Label; adverseEffects?: never } | { adverseEffects: Label; access?: never });

export type DossierResult = Pick<DossierArticle, 'summary' | 'readings'>;
export type DossierCriterion =
  | readonly ['when' | 'benefit' | 'practical' | 'access' | 'adverseEffects' | 'limit', Label]
  | readonly ['outcome', Label, Record<Label, DossierResult>];

export type DossierAssessment = { label: Label; readings: DossierArticle['readings'] };
export type DossierGoal = {
  label: Label;
  prompt: Label;
  criterion: Extract<DossierCriterion, readonly ['outcome', Label, unknown]>;
  featured: Label[];
  check: Label;
  // Editorial tags for the selected evidence, independent of the four featured examples.
  benefitSignals: Label[];
  followUp?: DossierArticle['readings'][number];
  assessment?: DossierAssessment;
};

export type DossierCombination = DossierArticle & {
  members: readonly [Label, Label];
  context: Label;
  outcomes: readonly [Label, Label];
};

export type DossierCombinations = {
  scope: readonly [DossierGoal['criterion'], DossierGoal['criterion']];
  intro: Label;
  trials: DossierCombination[];
  separateExample: DossierCombination;
};

export interface DossierGroup {
  question: Label;
  options: DossierOption[];
  presentation?: {
    intro: Label;
    comparison: Label;
    caution: Label;
    action: Label;
    back: Label;
    choose: Label;
    assessment?: DossierAssessment;
    goals?: DossierGoal[];
    priorityAssessment?: DossierAssessment;
    combinations?: DossierCombinations;
    criteria: DossierCriterion[];
    columnAction?: Label;
    scope?: { label: Label; url: string; language: string };
    followUp: DossierArticle['readings'][number];
  };
}

// An ordered index for a published document. Section order is for display only.
export interface DossierBranch extends DossierArticle {
  feature: Label;
  investigation: Label;
}

// Each endpoint describes the link as seen from the other article.
// Article identity uses the same untranslated question key as the guide index.
export interface DossierLink {
  article: DossierArticle;
  relation: Label;
  teaser: Label;
  group?: {
    label: Label;
    summary: Label;
    citation?: { title: string; url: string; language: 'en' | 'fr' };
    summaryHeading?: Label;
    // Reference scope only. A mention without an appraised link has no graph endpoint.
    coverage?: {
      label: Label;
      topics: Label[];
      reportable?: boolean;
      introduction: Label;
      note: Label;
      source: { label: Label; url: string; language: 'en' | 'fr' };
    };
  };
}

export interface DossierNetwork {
  label: Label;
  pairs: [from: DossierLink, to: DossierLink][];
}

export interface DossierMap {
  network?: DossierNetwork;
  topicLabel: Label;
  topics: {
    label: Label;
    branches: DossierBranch[];
    references?: { label: Label; url: string }[];
  }[];
  viewLabel: Label;
  features: Label;
  investigations: Label;
  caveat: Label;
}

export interface DossierGuide {
  question: Label;
  summary: Label;
  issuer: Label;
  status: Label;
  back: Label;
  source?: { label: Label; url: string; language: 'fr' | 'en' };
  scope?: { label: Label; items: Label[] };
  map?: DossierMap;
  filters?: { label: Label; items: { label: Label; categories?: Label[] }[] };
  sections: (DossierArticle & {
    category: Label;
    teaser: Label;
    explore?: DossierOption['explore'];
  })[];
}

export interface DossierAccess {
  returnLabel?: Label;
  title: Label;
  category: Label;
  aliases?: Label;
  featured?: boolean;
  target:
    | { kind: 'directory' }
    | { kind: 'symptom'; guide: Label; topic: Label; summary: Label }
    | { kind: 'article'; path: Label[]; group?: Label };
}

// An entry describes an indexed excerpt. Publication scope is not a joint patient outcome.
export interface ObservationGroup {
  // All subjects are required for inclusion in this group.
  subjects: Label[];
  population: Label;
  total: number;
  observations: { term: Label; count: number; measure?: Label }[];
}

export type ConceptStudy = {
  groups: ObservationGroup[];
  topicLink?: { subjects: [Label, Label]; reason: Label };
  author: string;
  year: number;
  url: string;
  locator: Label;
  reported: Label[];
  broader?: Partial<Record<Label, Label>>;
  population: Label;
  result: Label;
  limit: Label;
};

export type StudyConnection = {
  via: Label;
  destination: Label;
  sides: [ConceptStudy, ConceptStudy];
};

export interface ConceptIndex {
  terms: { label: Label; aliases?: Label; destination?: Label }[];
  example: Label[];
  studies: ConceptStudy[];
  connections: StudyConnection[];
}

// Document function is distinct from certainty and human review status.
export type ComparisonSource = {
  kind:
    | 'guide'
    | 'report'
    | 'criteria'
    | 'information'
    | 'terminology'
    | 'consensus'
    | 'meta'
    | 'systematic'
    | 'review'
    | 'study'
    | 'discussion';
  credit: Label | { author: string; year: number };
  url: string;
  language: 'en' | 'fr';
};
export type ComparisonNote = { text: Label; source: ComparisonSource };

export type ComparisonEvidence = ComparisonNote & { heading: Label; detail?: Label };
export type ComparisonPair = {
  topics: [Label, Label];
  // A scoped source may precede the direct answer. Keep further evidence in studies.
  context?: ComparisonNote;
  summary: ComparisonNote;
  studies: ComparisonEvidence[];
  highlight?: {
    heading: Label;
    queries: Label[];
    disclosure: Label;
    distinction: Label;
  };
};

export type ConceptReading = {
  title: Label;
  role: Label;
  question: Label;
  answer: Label;
  evidence: ComparisonEvidence[];
  related: Label[];
};

export type TopicRelations = {
  teaser: Label;
  title: Label;
  action: Label;
  overview: Label;
  subject: ConceptReading;
  branches: ConceptReading[];
  facets: [ConceptReading, ConceptReading];
  unresolved: ConceptReading;
};

export interface TopicComparison {
  relations?: TopicRelations;
  title: Label;
  entries: {
    topic: Label;
    signs: ComparisonNote;
    investigations: ComparisonNote;
  }[];
  pairs: ComparisonPair[];
  contrast: {
    topics: [Label, Label];
    study: ConceptStudy;
    outcomes: Label[];
    heading: Label;
    limit: Label;
  };
  scope: Label;
}

export interface TopicDossier {
  directoryLabel?: Label;
  comparison?: TopicComparison;
  conceptIndex?: ConceptIndex;
  access?: DossierAccess[];
  title: Label;
  shortcut: Label;
  open: Label;
  introduction: Label;
  entries: ({
    situation: Label;
    teaser: Label;
  } & (DossierArticle | DossierGroup | DossierGuide))[];
}

export interface Brief {
  targets?: BriefTarget[];
  position: Label;
  scope: Label;
  benefit: Label;
  takeaway?: Label;
  reductionId?: string;
  benefitId?: string;
  safety?: { body: Label; citation: Label; url: string };
  limit: Label;
  guidance?: {
    source: Source;
    reference: string;
    entryLabel?: Label;
    basis?: Source;
    otherPosition?: DossierArticle['readings'][number];
  };
  detail?: { title: Label; body: Label; citation: Label; url: string };
  related?: { key: string; label: Label; position: Label };
  checks: Label[];
}
export interface Question {
  rootId?: string;
  membership?: Record<string, Term[]>;
  catalogueGroup?: Label;
  key: string;
  /** Optional short query for a featured example on the local home page. */
  suggestedSearch?: Label;
  notificationTitle?: Label;
  subscriptionTopics?: Label[];
  scope: Label;
  title: Label;
  summary: Label;
  definition: Label;
  background?: Background;
  interpretation?: { basisId: string };
  limits: Label;
  missing: Label;
  conditions: Term[];
  operator: 'and' | 'or' | 'not' | 'context';
  predicate: Label;
  junction: Label;
  branches: Branch[];
  assertions: Assertion[];
  synthetic?: boolean;
  calculation?: Label;
  agreement: Label;
  comparison?: 'byReview' | 'byOutcome' | 'byComparator';
  series?: PairedSeries;
  reviewMap?: ReviewMap;
  draftReview?: DraftReview;
  brief?: Brief;
  dossier?: TopicDossier;
}
export type Match =
  | 'exact'
  | 'partial'
  | 'divergent'
  | 'humanOnly'
  | 'machineOnly'
  | 'unknown'
  | 'gap';
export interface Pair {
  branches?: { name: Label; arms: ('H0' | 'A0' | 'R')[] }[];
  id: string;
  match: Match;
  human?: Label;
  machine?: Label;
  reference: Label;
  critical?: boolean;
  fault?: boolean;
}
// Supplied, frozen alignments for a single question. An R-only entry is a coverage check.
export type DraftItem = Pair & { explanation: Label };
export interface DraftReview {
  id: string;
  items: DraftItem[];
}
export type Action = 'accept' | 'keep' | 'reject' | 'correct' | 'defer' | 'add' | 'undo';
export interface Revision {
  sequence: number;
  id: string;
  action: Action;
  reason: string;
  before?: string;
  after?: string;
  at: string;
  actor: string;
  verified: boolean;
  evidenceScope: EvidenceScope;
  supersedes?: number;
  briefChange?: BriefChange;
}
export interface Corpus {
  snapshot: string;
  manualPassages?: Source[];
  updated: string;
  policyVersion: string;
  questions: Question[];
  pairs: Pair[];
}
export interface WorkbenchProvider {
  load: () => Promise<Corpus>;
}

export interface Selection {
  key: string;
  focus: string;
  node?: string;
  expanded: string[];
  pins: string[];
  reading: Reading;
  lastAnalysis?: Exclude<Reading, 'card'>;
  list?: boolean;
  reviewLayer?: 'reports' | 'findings';
  reportId?: string;
  compareReports?: boolean;
  resultOpen?: boolean;
  outcomeOpen?: boolean;
  isolateOutcome?: boolean;
  showSources?: boolean;
  participant?: string;
  zoom: number;
}
export const initialSelection = (q: Question): Selection => ({
  key: q.key,
  focus: q.rootId ?? q.assertions[0].id,
  expanded: q.branches.flatMap((b) => (b.detail ? [b.detail.id] : [])),
  pins: [],
  reading: 'card',
  zoom: 1,
});

// The card and the detailed analysis share one exploration. Neither is an account role.
export function switchReading(s: Selection, mode: ReadingMode): Selection {
  if (mode === 'practitioner') {
    return s.reading === 'card' ? s : { ...s, lastAnalysis: s.reading, reading: 'card' };
  }
  return s.reading === 'card' ? { ...s, reading: s.lastAnalysis ?? 'path' } : s;
}

export function changeMembership(values: string[], id: string) {
  return values.includes(id) ? values.filter((v) => v !== id) : [...values, id];
}

export function evidenceFor(q: Question, id: string) {
  const item = q.assertions.find((a) => a.id === id);
  if (!item) throw new Error('Unresolved assertion ' + id);
  return item;
}

export function eligible(q: Question, evidenceScope: EvidenceScope) {
  return q.assertions.filter((a) => a.policy[evidenceScope].status === 'include');
}

export function readingState(q: Question, evidenceScope: EvidenceScope) {
  const included = eligible(q, evidenceScope);
  if (!included.length) return 'empty';
  if ((q.comparison || q.series) && included.length !== q.assertions.length) return 'partial';
  return 'ready';
}

export function activeBranches(q: Question, evidenceScope: EvidenceScope) {
  const ids = eligible(q, evidenceScope).map((a) => a.id);
  return q.branches
    .filter((b) => ids.includes(b.id))
    .map((b) => ({
      ...b,
      detail: b.detail && ids.includes(b.detail.id) ? b.detail : undefined,
    }));
}

export function isExpanded(s: Selection, id: string) {
  return s.expanded.includes(id) || s.pins.includes(id);
}
