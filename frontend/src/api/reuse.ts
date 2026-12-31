import { apiFetch, apiFetchBlob } from './client';

export type Mode = 'references' | 'statements';
export type Action = 'propose' | 'accept' | 'return' | 'exclude' | 'defer';
export interface Meaning {
  wording: string;
  direction: string;
  scope: string;
  comparator: string;
  timeframe: string;
  uncertainty: string;
}
export interface Evidence {
  relation: string;
  revision: string;
  original: string;
  original_direction: string | null;
  corrected_wording: string | null;
  category: 'finding' | 'guidance';
  excerpt: string;
  assessment: string;
  model: string | null;
  note: { fr: string; en: string } | null;
  roles: { role: string; label: string; id: string }[];
  scope: Record<string, unknown> | null;
  document: {
    id: string;
    title: string;
    url: string;
    locator: string;
    year: number;
    revision: string;
    issuer?: string;
    jurisdiction?: string;
    edition?: string;
  };
  extractions: { id: string; model: string | null; created_at: string }[];
}
interface EventRow {
  id: string;
  action: Action;
  at: string;
  meaning: Meaning | null;
  reason: string;
}
export interface Candidate {
  evidence: Evidence;
  fingerprint: string;
  events: EventRow[];
}
export interface Workspace {
  items: Candidate[];
  received: boolean;
  missing: number;
  version: number;
}
export interface Manifest {
  fingerprint: string;
  mode: Mode;
  excluded: number;
  nodes: {
    id: string;
    name: string;
    kind: string;
    direction?: string;
    scope?: string;
    uncertainty?: string;
  }[];
  relationships: { start: string; end: string; role: string }[];
}
interface Selection {
  mode: Mode;
  relations: string[];
}
interface Decision {
  relation: string;
  fingerprint: string;
  action: Action;
  reason: string;
  meaning: Meaning | null;
}

const root = (id: string) => '/research-graphs/reviews/' + encodeURIComponent(id) + '/reuse';
const post = (data: object) => ({
  method: 'POST',
  body: JSON.stringify(data),
  headers: { 'Content-Type': 'application/json' },
});
export const reuse = {
  workspace: (id: string) => apiFetch<Workspace>(root(id)),
  record: (id: string, data: Decision) => apiFetch<{ action: Action }>(root(id), post(data)),
  preview: (id: string, data: Selection) => apiFetch<Manifest>(root(id) + '/preview', post(data)),
  download: async (id: string, data: Selection, manifest: Manifest) => {
    const response = await apiFetchBlob(
      root(id) + '/download',
      post({ ...data, fingerprint: manifest.fingerprint }),
    );
    if (response.headers.get('content-type') !== 'application/zip')
      throw new Error('Unexpected package');
    const url = URL.createObjectURL(await response.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = 'research-' + manifest.mode + '-' + manifest.fingerprint.slice(0, 12) + '.zip';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  },
};
