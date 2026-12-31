import { createContext } from 'react';
import { discoverySelection } from '../research/discoveryLinks';
import { physicianSelection } from '../research/physicianLinks';
import { publicationUrl } from '../research/readingTrail';

export const kinds = ['consultation', 'topic', 'study', 'finding', 'passage', 'source'] as const;
export type Kind = (typeof kinds)[number];
export type Target = {
  kind: Kind;
  id: string;
  title: string;
  version?: string;
  original?: string;
};
export type Entry = Target & {
  path: string;
  clinicalList?: string;
  folder: string;
  note: string;
  changed?: boolean;
};

export function same(a: Target, b: Target) {
  return a.kind === b.kind && a.id === b.id;
}

// Only replay the public reading. Never persist private graphs, account URLs or arbitrary router state.
export function readingPath(path: string) {
  const url = new URL(path, 'https://reader.invalid');
  if (url.origin !== 'https://reader.invalid') throw new Error('Invalid origin');
  if (/^\/(sources|relations|entities)\/[a-zA-Z0-9_-]+$/.test(url.pathname)) return url.pathname;
  if (url.pathname !== '/') throw new Error('Invalid reading');
  const params = url.searchParams;
  const result = new URLSearchParams({
    ...discoverySelection(params),
    ...physicianSelection(params),
  });
  for (const key of [
    'mode',
    'q',
    'topic',
    'context',
    'opposed',
    'view',
    'node',
    'nodeRole',
    'groupPage',
    'claim',
    'relation',
    'outcome',
    'via',
    'branch',
    'layer',
    'against',
    'panel',
  ]) {
    const value = params.get(key);
    if (value) result.set(key, value);
  }
  return '/?' + result.toString();
}

function parse(raw: string | null): Entry[] {
  if (raw === null) return [];
  const entries = JSON.parse(raw);
  if (!Array.isArray(entries)) throw new Error('Invalid notebook');
  const seen = new Set<string>();
  for (const e of entries) {
    if (
      !e ||
      !kinds.includes(e.kind) ||
      ![e.id, e.title, e.folder, e.note, e.path].every((v) => typeof v === 'string') ||
      !e.id ||
      !e.title ||
      readingPath(e.path) !== e.path ||
      (e.original !== undefined &&
        (!publicationUrl(e.original) || typeof e.original !== 'string')) ||
      (e.version !== undefined && typeof e.version !== 'string') ||
      (e.clinicalList !== undefined && typeof e.clinicalList !== 'string') ||
      (e.changed !== undefined && typeof e.changed !== 'boolean') ||
      seen.has(e.kind + ':' + e.id)
    )
      throw new Error('Invalid favorite');
    seen.add(e.kind + ':' + e.id);
  }
  return entries;
}

type Snapshot = { entries: Entry[]; error?: 'readError' | 'writeError' };

export function createNotebook(owner: string | null) {
  const key = 'hyphagraph:notebook:1:' + (owner ? 'user:' + owner : 'guest');
  const listeners = new Set<() => void>();
  let snapshot: Snapshot = { entries: [] };
  function publish(next: Snapshot) {
    snapshot = next;
    listeners.forEach((listener) => listener());
  }
  function load() {
    try {
      publish({ entries: parse(localStorage.getItem(key)) });
    } catch {
      publish({ entries: [], error: 'readError' });
    }
  }
  function refresh(e: StorageEvent) {
    if (e.key === key || e.key === null) load();
  }
  load();
  return {
    snapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (listeners.size === 1) window.addEventListener('storage', refresh);
      return () => {
        listeners.delete(listener);
        if (!listeners.size) window.removeEventListener('storage', refresh);
      };
    },
    reload: load,
    save(previous: Entry | undefined, next: Entry | undefined) {
      if (!previous && !next) return false;
      let entries: Entry[];
      try {
        entries = parse(localStorage.getItem(key));
      } catch {
        publish({ entries: [], error: 'readError' });
        return false;
      }
      const index = entries.findIndex((item) => same(item, previous ?? next!));
      // Refuse to overwrite a note changed in another tab.
      if (JSON.stringify(entries[index]) !== JSON.stringify(previous)) {
        publish({ entries, error: 'writeError' });
        return false;
      }
      if (!next) entries.splice(index, 1);
      else if (index < 0) entries.unshift(next);
      else entries[index] = next;
      try {
        const raw = JSON.stringify(entries);
        parse(raw);
        if (entries.length) localStorage.setItem(key, raw);
        else localStorage.removeItem(key);
      } catch {
        publish({ ...snapshot, error: 'writeError' });
        return false;
      }
      publish({ entries });
      return true;
    },
  };
}

export const NotebookContext = createContext<ReturnType<typeof createNotebook> | null>(null);
