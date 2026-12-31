import type { Language } from './discovery';
import table from './searchEquivalents.json';

// "broader" covers a drug class or a wider term. The reader is told that it is not
// a strict equivalent, and these questions stay behind direct matches.
type Kind = 'molecule' | 'meaning' | 'broader';
type Entry = { kind: Kind; terms: string[]; search: Record<Language, string>; lang?: Language };
export type Equivalent = { typed: string; search: string; kind: Kind };

/** Lower-case, unaccented words separated by single spaces. */
export const normal = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const index = (table as Entry[])
  .flatMap((entry) => entry.terms.map((term) => ({ ...entry, term, key: normal(term) })))
  // "weaning off" before "weaning".
  .sort((a, b) => b.key.length - a.key.length);

/** The query with each listed term replaced, or null when it contains none. Every other
 *  word stays, so an age, a pregnancy or a negation still applies. */
export function withEquivalents(query: string, lang: Language) {
  let rest = ' ' + normal(query) + ' ';
  const used: Equivalent[] = [];
  for (const { key, term, search, kind, lang: only } of index) {
    if ((only && only !== lang) || !rest.includes(' ' + key + ' ')) continue;
    rest = rest.split(' ' + key + ' ').join(' ' + normal(search[lang]) + ' ');
    used.push({ typed: term, search: search[lang], kind });
  }
  return used.length ? { query: rest.trim(), used } : null;
}
