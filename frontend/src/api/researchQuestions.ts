import { apiFetch } from './client';
import type { FindingRef, GraphSnapshot } from './researchGraphs';
import type { PassageRead } from '../types/relation';

export interface Anchor {
  pin: FindingRef;
  title: string;
  url: string | null;
  year: number | null;
  source_revision: string;
  passage: PassageRead | null;
}
export interface Question {
  id: string;
  previous_id: string | null;
  created_at: string;
  number: number;
  text: string;
  via: string;
  focus: string | null;
  evidence: [Anchor, Anchor];
  changed: boolean;
}
type Ask = {
  entity_id: string;
  pins: [FindingRef, FindingRef];
  text: string;
  via: string;
  focus?: string;
} & ({ name: string } | { graph_id: string; number: number });
const root = '/research-graphs';
export const researchQuestions = {
  ask: (data: Ask) =>
    apiFetch<{ graph: GraphSnapshot; question: Question }>(root + '/questions', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  list: (graph: string) =>
    apiFetch<Question[]>(root + '/' + encodeURIComponent(graph) + '/questions'),
  edit: (id: string, text: string) =>
    apiFetch<Question>(root + '/questions/' + encodeURIComponent(id), {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
};
