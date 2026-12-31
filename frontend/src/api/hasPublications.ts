import { apiFetch } from './client';
import type { CareEntry, PublicationRef } from './physicianExamples';

export interface GuidanceTask extends PublicationRef {
  role: 'author' | 'reviewer' | 'admin';
  question: string;
  status:
    | 'published'
    | 'pending'
    | 'ready'
    | 'validated'
    | 'expired'
    | 'revoked'
    | 'revise'
    | 'stale';
  reviewer_id: string | null;
  expires_at: string | null;
  correction: string | null;
  reference: string | null;
}

export type GuidanceCommand =
  | { action: 'submit'; reviewer_id: string }
  | { action: 'verify'; reviewer_id: string; reference: string; expires_at: string }
  | { action: 'approve'; human_confirmed: true }
  | { action: 'revise' | 'revoke'; reason: string }
  | { action: 'withdraw' };

const path = '/research-graphs/guidance/publications';
const send = (url: string, body: object) =>
  apiFetch<PublicationRef>(url, { method: 'POST', body: JSON.stringify(body) });
export const hasPublications = {
  publish: (run_id: string, entry: CareEntry) => send(path, { run_id, entry }),
  tasks: (preparing: boolean) =>
    apiFetch<GuidanceTask[]>(path + '?preparing=' + preparing, { cache: 'no-store' }),
  update: (id: string, command: GuidanceCommand) => send(path + '/' + id, command),
};
