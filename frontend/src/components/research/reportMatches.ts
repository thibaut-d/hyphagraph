import tables from './reviewTables.json';

export interface Report {
  ref: number;
  rows: number[];
  surname: string;
  year: string;
  source: string;
  volume?: string;
  fpage?: string;
  doi?: string;
  pmid?: string;
}

export interface Review {
  pmid: string;
  url: string;
  reports: Report[];
}

export function publicationId(url: string) {
  return /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)\/?(?:[?#].*)?$/.exec(url)?.[1];
}

export function reviewFor(url: string): Review | undefined {
  const id = publicationId(url);
  return tables.find((table) => table.pmid === id);
}

function comparableJournal(source: string) {
  return source.toLowerCase().replace(/moxibustion$/, 'moxibust');
}

// Never merge cohorts or attribute review-level matches to individual estimates.
type Identifiers = Pick<Report, 'doi' | 'pmid'>;
export function matchIdentifiers(a: Identifiers, b: Identifiers) {
  const doi = a.doi?.toLowerCase();
  const other = b.doi?.toLowerCase();
  const sameId = (doi && doi === other) || (a.pmid && a.pmid === b.pmid);
  const conflict = (doi && other && doi !== other) || (a.pmid && b.pmid && a.pmid !== b.pmid);
  return { sameId, conflict };
}

export function matchReports(a: Report, b: Report) {
  const { sameId, conflict } = matchIdentifiers(a, b);
  if (sameId) return conflict ? 'conflict' : 'shared';
  if (
    a.surname === b.surname &&
    a.year === b.year &&
    comparableJournal(a.source) === comparableJournal(b.source) &&
    a.volume &&
    a.volume === b.volume &&
    a.fpage &&
    a.fpage === b.fpage
  )
    return conflict ? 'conflict' : 'possible';
}

export function compareReviews(a?: Review, b?: Review) {
  if (!a || !b || a.pmid === b.pmid) return;
  const matches = a.reports.flatMap((left) =>
    b.reports.map((right) => ({ left, right, kind: matchReports(left, right) })),
  );
  return {
    shared: matches.filter((m) => m.kind === 'shared'),
    pending: matches.filter((m) => m.kind === 'possible' || m.kind === 'conflict'),
  };
}
