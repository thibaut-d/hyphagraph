import { apiFetch } from './client';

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

export interface GraphSnapshot extends GraphVersion {
  pins: FindingRef[];
}

const root = '/research-graphs';
const versions = (graph: string) => root + '/' + encodeURIComponent(graph) + '/versions';
const post = (path: string, data: object) =>
  apiFetch<GraphSnapshot>(path, { method: 'POST', body: JSON.stringify(data) });

export const researchGraphs = {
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
