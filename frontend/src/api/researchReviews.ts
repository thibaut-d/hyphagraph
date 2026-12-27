import { apiFetch } from './client';
import type { PassageRead } from '../types/relation';
import type { GraphVersion, GraphSnapshot } from './researchGraphs';

export type ReviewAction = 'ready' | 'revise';

export interface Citation {
  relation: string;
  field: 'wording' | 'limits';
}
export interface CardText {
  citations?: Citation[];
  question: string;
  scope: string;
  wording: string;
  limits: string;
}

export type EditorialAction = 'revise' | 'approve';
export type CardCommand =
  | (CardText & { action: 'save'; previous: string | null })
  | { action: 'submit'; draft_id: string }
  | { action: EditorialAction; draft_id: string; reason: string };

export interface CardRevision extends CardText {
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

export interface ReviewDetail extends ReviewEntry {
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

export const researchReviews = {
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
  ) =>
    post(item(id) + '/decision', {
      action,
      reason,
      accept_correction_for: acceptCorrectionFor,
      accept_readings: acceptReadings,
    }),
};

export function reviewPath(review: ReviewEntry) {
  return (
    '/?' + new URLSearchParams({ review: review.id, topic: review.version.entity_id, work: '1' })
  );
}
