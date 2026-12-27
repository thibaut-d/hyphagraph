import { apiFetch } from './client';

export interface Verification {
  draft_id: string;
  topic_id: string;
  reference: string;
  expires_at: string;
}

export interface ReviewerCheck extends Verification {
  id: string;
  reviewer_id: string;
  verified_by: string;
  created_at: string;
  decision_id: string | null;
  revoked_by: string | null;
  revoked_at: string | null;
  revocation_reason: string | null;
}

const path = (user: string) => '/admin/users/' + encodeURIComponent(user) + '/reviewer-checks';

const post = (url: string, data: object) =>
  apiFetch<ReviewerCheck>(url, { method: 'POST', body: JSON.stringify(data), cache: 'no-store' });

export const reviewerChecks = {
  list: (user: string) => apiFetch<ReviewerCheck[]>(path(user), { cache: 'no-store' }),
  verify: (user: string, data: Verification) => post(path(user), data),
  revoke: (user: string, id: string, reason: string) =>
    post(path(user) + '/' + encodeURIComponent(id) + '/revoke', { reason }),
};
