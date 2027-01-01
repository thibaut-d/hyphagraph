import { areas, goals, type Language } from './discovery';
import { commonArea, needs } from './practiceNav';
import { practiceSubject } from './practiceSubjects';
import clinical from './clinicalOrder.json';
import studies from './studyOrder.json';

export const levels = ['general', 'focused', 'specialist'] as const;
export type Level = (typeof levels)[number];
export type Preferences = { sort: string; level: string; theme: string; need: string };
export type ListKind = 'clinical' | 'study';
export type Entry<T> = {
  item: T;
  title: string;
  area: string;
  /** Topics shown and filtered when they are narrower than the area. */
  themes?: string[];
  needs: string[];
  priority: number;
  level: Level;
  match?: number;
};

// An explicit editorial order, independent of file dates, clicks, study size
// and strength of evidence. A given ID keeps the same level in both languages.
function priorities(order: Record<Level, string[]>) {
  const ranks = new Map<string, { level: Level; priority: number }>();
  for (const level of levels)
    for (const id of order[level]) {
      if (ranks.has(id)) throw new Error('Duplicate question in editorial order: ' + id);
      ranks.set(id, { level, priority: ranks.size });
    }
  return (id: string) => {
    const rank = ranks.get(id);
    if (!rank) throw new Error('Missing editorial classification for ' + id);
    return rank;
  };
}

export const clinicalPriority = priorities(clinical);
export const studyPriority = priorities(studies);
export const defaults: Preferences = { sort: '', level: '', theme: '', need: '' };
export function keys(kind: ListKind) {
  return { sort: kind + 'Sort', level: kind + 'Level', theme: kind + 'Theme', need: kind + 'Need' };
}
export function readOptions(params: URLSearchParams, kind: ListKind): Preferences {
  const k = keys(kind);
  const sort = params.get(k.sort);
  const theme = params.get(k.theme) ?? '';
  const tasks: readonly string[] = kind === 'clinical' ? needs.map((n) => n.id) : goals;
  return {
    sort: sort === 'specific' || sort === 'az' ? sort : '',
    level: levels.find((value) => value === params.get(k.level)) ?? '',
    theme:
      Object.prototype.hasOwnProperty.call(areas, theme) ||
      (kind === 'clinical' && (theme === commonArea || practiceSubject(theme)))
        ? theme
        : '',
    need: tasks.find((t) => t === params.get(k.need)) ?? '',
  };
}
export function writeOptions(params: URLSearchParams, kind: ListKind, options: Preferences) {
  const next = new URLSearchParams(params);
  const k = keys(kind);
  for (const field of Object.keys(k) as (keyof Preferences)[]) {
    if (options[field]) next.set(k[field], options[field]);
    else next.delete(k[field]);
  }
  return next;
}

export function accepts<T>(row: Entry<T>, options: Preferences) {
  return (
    (!options.theme || row.area === options.theme || !!row.themes?.includes(options.theme)) &&
    (!options.need || row.needs.includes(options.need)) &&
    (!options.level || row.level === options.level)
  );
}

export function ordered<T>(rows: Entry<T>[], options: Preferences, lang: Language) {
  const collator =
    options.sort === 'az' ? new Intl.Collator(lang, { sensitivity: 'base', numeric: true }) : null;
  return rows
    .filter((row) => accepts(row, options))
    .sort((a, b) => {
      if (collator) return collator.compare(a.title, b.title) || a.priority - b.priority;
      if (options.sort === 'specific')
        return levels.indexOf(b.level) - levels.indexOf(a.level) || a.priority - b.priority;
      return (a.match ?? 0) - (b.match ?? 0) || a.priority - b.priority;
    });
}
