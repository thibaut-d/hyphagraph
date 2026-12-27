import { apiFetch } from './client';
import type { CorrectionField, FindingRequest } from './findingRequests';

export interface FindingRef {
  claim: string;
  relation: string;
  source: string;
  revision: string;
}

export interface EvidenceChange {
  source_id: string;
  previous: string | null;
  current: string | null;
  title: string | null;
  year: number | null;
  previous_date: string | null;
  current_date: string | null;
  fields: string[];
  selected: string[];
  omitted: string[];
  finding_changed: boolean;
  reselect: boolean;
}

export interface GraphVersion {
  changes?: EvidenceChange[];
  can_reassess?: boolean;
  graph_id: string;
  entity_id: string;
  name: string;
  number: number;
  based_on: number | null;
  created_at: string;
  count: number;
}

export interface SupportingLocation {
  label: string;
  block?: string | null;
}
export interface SelectedReading {
  support?: SupportingLocation | null;
  request_id: string | null;
  wording: string;
  evidence: FindingRequest['evidence'];
}
export interface EditInput {
  field: CorrectionField;
  value: string;
  reason: string;
  support: SupportingLocation;
  opinion_token: string;
}
export interface GraphFieldEdit extends EditInput {
  evidence: FindingRequest['evidence'];
  original: string;
  review_id: string;
  reviewer_id: string;
  author_id: string;
  based_on: number;
  created_at: string;
  previous_source: string;
}
export interface GraphSnapshot extends GraphVersion {
  field_edits?: GraphFieldEdit[];
  readings?: SelectedReading[];
  pins: FindingRef[];
}

const root = '/research-graphs';
const versions = (graph: string) => root + '/' + encodeURIComponent(graph) + '/versions';
const post = (path: string, data: object) =>
  apiFetch<GraphSnapshot>(path, { method: 'POST', body: JSON.stringify(data) });

const boundary = (snapshot: GraphSnapshot) => ({
  expected_version: snapshot.number,
  editions: Object.fromEntries((snapshot.changes ?? []).map((c) => [c.source_id, c.current])),
});
export const researchGraphs = {
  correctField: (review: string, snapshot: GraphSnapshot, relation: string, edit: EditInput) =>
    post(root + '/reviews/' + encodeURIComponent(review) + '/field-corrections', {
      ...boundary(snapshot),
      relation,
      ...edit,
    }),
  reassess: (snapshot: GraphSnapshot) =>
    post(root + '/' + encodeURIComponent(snapshot.graph_id) + '/reassess', boundary(snapshot)),
  selectProposal: (
    id: string,
    target: ({ name: string } | { graph_id: string; expected_version: number }) & {
      support?: SupportingLocation;
    },
  ) => post(root + '/requests/' + encodeURIComponent(id) + '/select', target),
  detach: (graph: GraphSnapshot, relation: string) =>
    post(versions(graph.graph_id), {
      expected_version: graph.number,
      based_on: graph.number,
      pins: graph.pins,
      drop_readings: [relation],
    }),
  all: () => apiFetch<GraphVersion[]>(root),
  library: (topic: string) =>
    apiFetch<GraphVersion[]>(root + '?entity_id=' + encodeURIComponent(topic)),
  history: (graph: string) => apiFetch<GraphVersion[]>(versions(graph)),
  read: (graph: string, version: number) =>
    apiFetch<GraphSnapshot>(versions(graph) + '/' + version),
  create: (topic: string, name: string, pins: FindingRef[]) =>
    post(root, { entity_id: topic, name, pins }),
  append: (graph: string, latest: number, base: number, pins: FindingRef[]) =>
    post(versions(graph), {
      expected_version: latest,
      based_on: base,
      pins,
    }),
};
