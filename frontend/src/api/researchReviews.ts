import { apiFetch } from './client';
import type { PassageRead } from '../types/relation';
import type { GraphVersion, GraphSnapshot } from './researchGraphs';
import type { CareEntry, PublicationRef } from './physicianExamples';

export type ReviewAction = 'ready' | 'revise';

export interface Citation {
  relation: string;
  field: 'wording' | 'limits';
}
export interface CardText {
  question: string;
  scope: string;
  wording: string;
  limits: string;
}

export interface CitedCardText extends CardText {
  citations?: Citation[];
}

export type EditorialAction = 'revise' | 'approve';
export type CardCommand =
  | (CitedCardText & { action: 'save'; previous: string | null; ai_run_id?: string })
  | { action: 'submit'; draft_id: string }
  | { action: EditorialAction; draft_id: string; reason: string; human_confirmed?: boolean }
  | { action: 'publish'; draft_id: string; entry: CareEntry; replaces: string | null }
  | { action: 'withdraw'; publication_id: string };

export interface CardRevision extends CitedCardText {
  qualification_current?: boolean;
  suggested_entry?: CareEntry | null;
  ai_run_id?: string | null;
  ai_model?: string | null;
  ai_changed_fields?: ('question' | 'scope' | 'wording' | 'limits')[] | null;
  id: string;
  clearance_id: string;
  number: number;
  author_id: string | null;
  created_at: string;
  submitted_at: string | null;
  decision: {
    actor_id: string | null;
    draft_id: string;
    action: EditorialAction;
    human_confirmed?: boolean;
    reason: string;
    created_at: string;
  } | null;
}

export interface ReviewEntry {
  has_card?: boolean;
  reuse_pending?: number;
  card_stage: 'private' | 'submitted' | EditorialAction | null;
  id: string;
  version: GraphVersion;
  received: boolean;
  submitted_at: string;
  question: string;
  action: ReviewAction | null;
}

export interface ProposedReading {
  relation: string;
  wording: string;
}

export type ImpactChoice = 'retain' | 'revise' | 'uncertain';
export interface ImpactOpinion {
  graph: ImpactChoice;
  card: ImpactChoice | null;
  reason: string;
  token: string;
}
interface Pair {
  relation: string;
  previous: string;
  current: string | null;
  selected: boolean;
}
interface Boundary {
  source: string;
  previous: string;
  current: string;
  findings: Pair[];
  draft: string | null;
}
export interface RecordedOpinion extends ImpactOpinion {
  boundary: Boundary;
  actor_id: string | null;
  created_at: string;
}
type Fields = Record<
  'statistic' | 'direction' | 'measure' | 'timeframe' | 'population' | 'comparator' | 'assertion',
  string | null
>;
export interface FindingDiff extends Pair {
  before: Fields | null;
  after: Fields | null;
  matched_before: boolean | null;
  matched_after: boolean | null;
}
interface ImportSpan {
  length: number | null;
  changed_length: number;
  excerpt: string;
}
export interface Comparison {
  token: string;
  boundary: Boundary;
  before: ImportSpan;
  after: ImportSpan;
  findings: FindingDiff[];
  opinion: RecordedOpinion | null;
}

export interface CardAssessment {
  draft: string;
  verdict: 'retain' | 'revise' | 'uncertain';
  reason: string;
}

export interface FieldCheck {
  token: string;
  checked_relations: string[];
  assessments: CardAssessment[];
}

export interface FieldReview {
  token: string;
  fragments: Record<string, { row: string; excerpt: string }[]>;
  prior_cards: (CitedCardText & {
    id: string;
    number: number;
    review_id: string;
    graph_version: number;
  })[];
  recorded: FieldCheck | null;
}

export interface ReviewDetail extends ReviewEntry {
  publication?: PublicationRef | null;
  publishable?: boolean;
  field_review?: FieldReview | null;
  opinions?: RecordedOpinion[];
  can_correct?: boolean;
  resubmitted_id?: string | null;
  correction?: {
    parent_id: string;
    items: (ProposedReading & { original: string; passage: PassageRead })[];
  } | null;
  cards: CardRevision[];
  version: GraphSnapshot;
  author_id: string | null;
  reviewer_id: string | null;
  changed: boolean;
  passage_hold?: boolean;
  decision: {
    actor_id: string | null;
    created_at: string;
    action: ReviewAction;
    reason: string;
  } | null;
}

const root = '/research-graphs/reviews';
const item = (id: string) => root + '/' + encodeURIComponent(id);
const post = (url: string, body: object) =>
  apiFetch<ReviewDetail>(url, { method: 'POST', body: JSON.stringify(body) });

const comparison = (id: string, source: string) =>
  item(id) + '/comparisons/' + encodeURIComponent(source);
export const researchReviews = {
  compare: (id: string, source: string) => apiFetch<Comparison>(comparison(id, source)),
  assess: (id: string, source: string, opinion: ImpactOpinion) =>
    apiFetch<Comparison>(comparison(id, source), { method: 'POST', body: JSON.stringify(opinion) }),
  list: () => apiFetch<ReviewEntry[]>(root),
  card: (id: string, command: CardCommand) => post(item(id) + '/cards', command),
  read: (id: string) => apiFetch<ReviewDetail>(item(id)),
  submit: (graph_id: string, number: number, reviewer_id: string, question: string) =>
    post(root, { graph_id, number, reviewer_id, question }),
  correct: (id: string, items: ProposedReading[]) => post(item(id) + '/corrections', { items }),
  decide: (
    id: string,
    action: ReviewAction,
    reason: string,
    acceptCorrectionFor?: string,
    acceptReadings?: string[],
    acceptFields?: string[],
    fieldCheck?: FieldCheck,
  ) =>
    post(item(id) + '/decision', {
      action,
      reason,
      accept_correction_for: acceptCorrectionFor,
      accept_readings: acceptReadings,
      accept_fields: acceptFields,
      field_check: fieldCheck,
    }),
};

export function reviewPath(review: ReviewEntry) {
  return (
    '/?' + new URLSearchParams({ review: review.id, topic: review.version.entity_id, work: '1' })
  );
}
