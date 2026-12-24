import { apiFetch } from './client';
import type { GraphVersion, GraphSnapshot } from './researchGraphs';

export type ReviewAction = 'ready' | 'revise';

export interface CardText {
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
  card_stage: 'private' | 'submitted' | EditorialAction | null;
  id: string;
  version: GraphVersion;
  received: boolean;
  submitted_at: string;
  question: string;
  action: ReviewAction | null;
}

export interface ReviewDetail extends ReviewEntry {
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
  decide: (id: string, action: ReviewAction, reason: string) =>
    post(item(id) + '/decision', { action, reason }),
};

export function reviewPath(review: ReviewEntry) {
  return (
    '/?' + new URLSearchParams({ review: review.id, topic: review.version.entity_id, work: '1' })
  );
}
