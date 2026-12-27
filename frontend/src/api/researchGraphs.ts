import { apiFetch } from './client';
import type { FindingRequest } from './findingRequests';

export interface FindingRef {
  claim: string;
  relation: string;
  source: string;
  revision: string;
}

export interface GraphVersion {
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
export interface GraphSnapshot extends GraphVersion {
  readings?: SelectedReading[];
  pins: FindingRef[];
}

const root = '/research-graphs';
const versions = (graph: string) => root + '/' + encodeURIComponent(graph) + '/versions';
const post = (path: string, data: object) =>
  apiFetch<GraphSnapshot>(path, { method: 'POST', body: JSON.stringify(data) });

export const researchGraphs = {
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
