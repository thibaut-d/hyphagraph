import { useState } from 'react';
import type { DossierArticle, DossierGuide, DossierLink, TopicDossier } from './model';

export interface ReadingPath {
  guide: TopicDossier['entries'][number] & DossierGuide;
  first: DossierArticle;
  links: DossierLink[];
}

export function pathKeys({ guide, first, links }: ReadingPath) {
  return [guide.question, first.question, ...links.map((link) => link.article.question)];
}

export function samePath(a: ReadingPath, b: ReadingPath) {
  return a.links.length === b.links.length && startsWith(a, b);
}

export function startsWith(path: ReadingPath, prefix: ReadingPath) {
  const keys = pathKeys(path);
  return pathKeys(prefix).every((id, i) => keys[i] === id);
}

export function endpoint(path: ReadingPath) {
  return path.links[path.links.length - 1]?.article ?? path.first;
}

// Resolve identifiers against the current directory and each explicit edge, in either direction.
export function resolvePath(dossier: TopicDossier, keys: unknown): ReadingPath | undefined {
  if (!Array.isArray(keys) || !keys.every((key) => typeof key === 'string')) return;
  const [id, root, ...steps] = keys;
  const guide = dossier.entries.find((item) => 'sections' in item && item.question === id);
  if (!guide || !('sections' in guide)) return;
  const map = guide.map;
  if (!map?.network || new Set([root, ...steps]).size !== steps.length + 1) return;
  const first = [...map.topics.flatMap((topic) => topic.branches), ...guide.sections].find(
    (article) => article.question === root,
  );
  if (!first) return;
  const links: DossierLink[] = [];
  let previous = root;
  for (const next of steps) {
    const { links: outgoing, incoming } = neighbors(map.network.pairs, previous);
    const link = [...outgoing, ...incoming].find((target) => target.article.question === next);
    if (!link) return;
    links.push(link);
    previous = next;
  }
  return { guide, first, links };
}

export function neighbors(pairs: [DossierLink, DossierLink][], question: string) {
  const links: DossierLink[] = [];
  const incoming: DossierLink[] = [];
  for (const [from, to] of pairs) {
    if (from.article.question === question) links.push(to);
    if (to.article.question === question) incoming.push(from);
  }
  return { links, incoming };
}

interface SavedPaths {
  paths: ReadingPath[];
  warning?: 'journeyUnavailable' | 'journeyOutdated';
}

function readSaved(dossier: TopicDossier, key: string): SavedPaths {
  let raw;
  try {
    raw = window.sessionStorage.getItem(key);
  } catch {
    return { paths: [], warning: 'journeyUnavailable' };
  }
  if (raw === null) return { paths: [] };
  let values: unknown;
  try {
    values = JSON.parse(raw);
  } catch {
    return { paths: [], warning: 'journeyOutdated' };
  }
  if (!Array.isArray(values)) return { paths: [], warning: 'journeyOutdated' };
  const paths: ReadingPath[] = [];
  for (const value of values) {
    const route = resolvePath(dossier, value);
    if (route && !paths.some((path) => samePath(path, route))) paths.push(route);
  }
  return { paths, warning: paths.length === values.length ? undefined : 'journeyOutdated' };
}

export function useReadingPaths(dossier: TopicDossier) {
  const key = 'hyphagraph:reading-paths:1:' + dossier.title;
  const [{ paths, warning }, setSaved] = useState(() => readSaved(dossier, key));
  const [recent, setRecent] = useState<ReadingPath[]>([]);

  function leave(route?: ReadingPath) {
    if (!route) return;
    setRecent((previous) => {
      if (previous.some((item) => startsWith(item, route) && !samePath(item, route)))
        return previous;
      return [route, ...previous.filter((item) => !startsWith(route, item))].slice(0, 5);
    });
  }

  function update(next: ReadingPath[]) {
    try {
      if (next.length) window.sessionStorage.setItem(key, JSON.stringify(next.map(pathKeys)));
      else window.sessionStorage.removeItem(key);
      setSaved({ paths: next });
    } catch {
      setSaved({ paths, warning: 'journeyUnavailable' });
    }
  }

  function toggle(route: ReadingPath) {
    const others = paths.filter((path) => !samePath(path, route));
    update(others.length === paths.length ? [...paths, route] : others);
  }

  return { paths, warning, recent, leave, toggle, clear: () => update([]) };
}
