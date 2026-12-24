import { apiFetch } from './client';
import type { GraphVersion, GraphSnapshot } from './researchGraphs';

export type ReviewAction = 'ready' | 'revise';

export interface ReviewEntry {
  id: string;
  version: GraphVersion;
  received: boolean;
  submitted_at: string;
  question: string;
  action: ReviewAction | null;
}

export interface ReviewDetail extends ReviewEntry {
  version: GraphSnapshot;
  author_id: string | null;
  reviewer_id: string | null;
  changed: boolean;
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
