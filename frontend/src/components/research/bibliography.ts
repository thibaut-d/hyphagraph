import data from './bibliographies.json';
import { matchIdentifiers, publicationId } from './reportMatches';

export interface Citation {
  anchor: string;
  ref: number;
  title?: string;
  surname?: string;
  year?: string;
  doi?: string;
  pmid?: string;
  different_marker?: number;
}
interface Bibliography {
  pmid: string;
  url: string;
  entries: Citation[];
}

export function sharedCitations(left: Citation[], right: Citation[]) {
  // Ambiguous identifiers or conflicting metadata cannot establish a unique pair.
  const candidates = left.flatMap((a) =>
    right.flatMap((b) => {
      const { sameId, conflict } = matchIdentifiers(a, b);
      if (!sameId) return [];
      const pmid = a.pmid && a.pmid === b.pmid ? a.pmid : undefined;
      const doi = a.doi && a.doi.toLowerCase() === b.doi?.toLowerCase() ? a.doi : undefined;
      const key = pmid ? 'pmid:' + pmid : 'doi:' + doi?.toLowerCase();
      return [
        {
          a,
          b,
          conflict,
          pmid,
          doi,
          key,
          label: [a.surname ?? b.surname ?? pmid ?? doi, a.year ?? b.year]
            .filter(Boolean)
            .join(' · '),
        },
      ];
    }),
  );
  const shared = candidates.filter(
    (m) => !m.conflict && candidates.every((c) => m === c || (c.a !== m.a && c.b !== m.b)),
  );
  return { shared, ambiguous: candidates.length - shared.length };
}

export function bibliographyPair(left?: string | null, right?: string | null) {
  const find = (url?: string | null): Bibliography | undefined =>
    data.find((d) => d.pmid === publicationId(url ?? ''));
  const a = find(left),
    b = find(right);
  if (!a || !b || a.pmid === b.pmid) return;
  return { a, b, ...sharedCitations(a.entries, b.entries) };
}
export type Pair = ReturnType<typeof bibliographyPair>;
export type Match = NonNullable<Pair>['shared'][number];
export function citationLink(url: string, c: Citation) {
  return url.split('#')[0] + '#' + encodeURIComponent(c.anchor);
}
