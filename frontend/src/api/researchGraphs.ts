import { apiFetch } from './client';
import type { CorrectionField, FindingRequest } from './findingRequests';
import type { DocumentExtractionPreview } from '../types/extraction';
import type { CardText } from './researchReviews';
import type { PhysicianExample, PublicationRef } from './physicianExamples';

export interface GuidanceItem {
  relation: string;
  locator: string;
  excerpt: string;
  url: string;
}

export interface PublicationPlan {
  guidance?: {
    publication?: PublicationRef | null;
    correction?: string | null;
    items: GuidanceItem[];
    selected: string[];
    latest: Preparation | null;
  } | null;
  extract_revision?: string | null;
  extract_kind?: 'abstract' | 'pdf' | 'txt' | 'web' | null;
  can_attach?: boolean;
  documents?: number;
  title: string;
  fingerprint: string;
  topics: { id: string; label: string; count: number }[];
  missing: number;
  conflicts: number;
  passages: number;
  abstracts: number;
}

export interface Preparation {
  abstract_only?: boolean;
  document_only?: boolean;
  issue: 'conflict' | 'missing' | 'changed' | 'unsupported' | 'size' | null;
  omitted: number;
  model: string | null;
  run_id: string | null;
  question: string | null;
  created_at: string | null;
  proposal: {
    entry: PhysicianExample['entry'];
    card: CardText;
    citations: {
      relation: string;
      revision: string;
      source: string;
      source_revision: string;
      wording: string;
      origin?: 'abstract' | 'passage' | 'document';
      excerpt?: string | null;
      scope_note?: string | null;
      document?: {
        kind: 'pdf' | 'txt' | 'web' | 'pmc' | 'has';
        sha256: string;
        start: number;
        end: number;
        excerpt: string;
      } | null;
      condition?: string | null;
      alternative?: string | null;
      quote: string;
      locator: string;
      url: string;
    }[];
  } | null;
}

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
const publication = (source: string) =>
  root + '/publications/' + encodeURIComponent(source) + '/preparation';
const versions = (graph: string) => root + '/' + encodeURIComponent(graph) + '/versions';
const post = (path: string, data: object) =>
  apiFetch<GraphSnapshot>(path, { method: 'POST', body: JSON.stringify(data) });

const boundary = (snapshot: GraphSnapshot) => ({
  expected_version: snapshot.number,
  editions: Object.fromEntries((snapshot.changes ?? []).map((c) => [c.source_id, c.current])),
});
export const researchGraphs = {
  guidanceSources: () =>
    apiFetch<{ id: string; title: string; edition: string }[]>(root + '/guidance'),
  prepareGuidance: (
    source: string,
    data: { relations: string[]; fingerprint: string; question: string; language: 'fr' | 'en' },
  ) =>
    apiFetch<Preparation>(publication(source) + '/guidance', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  extractPublication: (source: string, revision: string) =>
    apiFetch<{ preview: DocumentExtractionPreview; omitted: number }>(
      publication(source) + '/extraction/' + encodeURIComponent(revision),
      { method: 'POST' },
    ),
  inspectPublication: (source: string) => apiFetch<PublicationPlan>(publication(source)),
  preparePublication: (
    source: string,
    data: { topic: string; fingerprint: string; question: string; language: 'fr' | 'en' },
  ) => post(publication(source), data),
  preparation: (version: GraphVersion, data?: { question: string; language: 'en' | 'fr' }) =>
    apiFetch<Preparation>(
      versions(version.graph_id) + '/' + version.number + '/preparation',
      data ? { method: 'POST', body: JSON.stringify(data) } : {},
    ),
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
