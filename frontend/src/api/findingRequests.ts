import { apiFetch } from './client';
import type { FindingRef } from './researchGraphs';
import type { AbstractMatch, PassageRead, TranscriptionRef } from '../types/relation';

export type CorrectionField = 'timeframe' | 'comparator' | 'outcome_measure';

export interface Target {
  entity_id: string;
  pin: FindingRef;
}
interface Evidence extends Target {
  original: string;
  source_revision: string;
  title: string;
  passage: PassageRead | null;
  context?: Partial<Record<CorrectionField | 'statistical_support', string | null>> | null;
  transcription_ref?: TranscriptionRef | null;
  abstract_match?: AbstractMatch | null;
  focus?: CorrectionField | null;
}
export interface Preview {
  evidence: Evidence;
  fingerprint: string;
}
interface Submission extends Target {
  focus?: CorrectionField;
  reviewer_id: string;
  fingerprint: string;
  reason: string;
  proposal: string | null;
}
export interface FindingRequest extends Omit<
  Submission,
  'fingerprint' | 'pin' | 'entity_id' | 'reviewer_id' | 'focus'
> {
  id: string;
  received: boolean;
  previous_request_id?: string | null;
  author_id: string | null;
  reviewer_id: string | null;
  created_at: string;
  evidence: Evidence;
  response: string | null;
  answered_at: string | null;
}

type DraftWrite = Omit<Submission, 'reviewer_id'> & { previous_id?: string };
export interface FindingDraft extends Pick<
  FindingRequest,
  'id' | 'reason' | 'proposal' | 'created_at' | 'evidence'
> {
  draft_id: string;
  based_on_request_id?: string | null;
  number: number;
  fingerprint: string;
}

interface CorrectionActivity {
  draft_version: string | null;
  draft_number: number | null;
  request_id: string | null;
  answered: boolean;
}

const root = '/research-graphs/requests';
const post = <T>(path: string, data: object) =>
  apiFetch<T>(root + path, { method: 'POST', body: JSON.stringify(data) });
export const findingRequests = {
  activity: (revision: string) =>
    apiFetch<CorrectionActivity>(root + '/activity/' + encodeURIComponent(revision)),
  revise: (id: string) => post<FindingDraft>('/' + encodeURIComponent(id) + '/revise', {}),
  drafts: (revision?: string) =>
    apiFetch<FindingDraft[]>(
      root + '/drafts' + (revision ? '?revision=' + encodeURIComponent(revision) : ''),
    ),
  history: (draftId: string) =>
    apiFetch<FindingDraft[]>(root + '/drafts/' + encodeURIComponent(draftId) + '/history'),
  save: (data: DraftWrite) => post<FindingDraft>('/drafts', data),
  submit: (version: string, reviewer_id: string) =>
    post<FindingRequest>('/drafts/' + encodeURIComponent(version) + '/send', { reviewer_id }),
  archive: (version: string) =>
    post<void>('/drafts/' + encodeURIComponent(version) + '/archive', {}),
  preview: (target: Target) => post<Preview>('/preview', target),
  list: () => apiFetch<FindingRequest[]>(root),
  send: (data: Submission) => post<FindingRequest>('', data),
  reply: (id: string, response: string) =>
    post<FindingRequest>('/' + encodeURIComponent(id) + '/reply', { response }),
};
