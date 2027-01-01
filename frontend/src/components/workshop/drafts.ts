import { createContext } from "react";

/**
 * Entries that are not numbers, such as "2,5 (1,2)". They stay out of the dossier, and
 * come back when their field is shown again. Named `study:field` or `search-index:field`.
 */
export const DraftsContext = createContext<Map<string, string>>(new Map());

export function forgetDrafts(drafts: Map<string, string>, isGone: (owner: string) => boolean): void {
  for (const name of [...drafts.keys()]) if (isGone(name.slice(0, name.lastIndexOf(":")))) drafts.delete(name);
}

/** The searches after a deleted one move up, and their entries with them. */
export function shiftSearchDrafts(drafts: Map<string, string>, deleted: number): void {
  const kept = [...drafts].flatMap(([name, text]): [string, string][] => {
    const index = Number(name.match(/^search-(\d+):results$/)?.[1] ?? -1);
    if (index < deleted) return [[name, text]];
    return index === deleted ? [] : [[`search-${index - 1}:results`, text]];
  });
  drafts.clear();
  kept.forEach(([name, text]) => drafts.set(name, text));
}
