import {
  evidenceFor,
  type Analysis,
  type Question,
  type Report,
  type ReviewMap,
  type Selection,
  type PrimaryPaper,
  type ReportRoster,
} from './model';

export const reportUrl = (r: Report) => 'https://pubmed.ncbi.nlm.nih.gov/' + r.pmid + '/';
export const reportLabel = (r: PrimaryPaper) => r.author + ' (' + r.year + ')';

export function groupFor(map: ReviewMap, focus: string) {
  const group = map.groups.find((item) => item.findings.includes(focus));
  if (!group) throw new Error('Unmapped finding ' + focus);
  return group;
}

// Keep the report layer and any compatible participant when following a
// result. normalizeReportFocus drops reports that do not support the result.
export function selectFinding(q: Question, selection: Selection, focus: string) {
  const branch = q.branches.find((item) => item.id === focus);
  if (!branch) throw new Error('Unmapped review branch ' + focus);
  const { participant } = selection;
  return {
    focus,
    node: branch.term.name,
    participant:
      participant && participant === evidenceFor(q, selection.focus).estimate?.outcome
        ? evidenceFor(q, focus).estimate?.outcome
        : participant,
  };
}

export function hasReportMap(map: ReviewMap, focus: string) {
  return map.analyses.some((a) => a.assertion === focus);
}

export function includedRow(analysis: Analysis, report: Report) {
  return analysis.rows.find((r) => r.report.pmid === report.pmid);
}

export function reportsFor(map: ReviewMap, focus: string) {
  const analysis = map.analyses.find((a) => a.assertion === focus);
  return analysis ? analysis.rows.map((row) => row.report) : (map.bibliography[focus] ?? []);
}

export function reportFor(map: ReviewMap, focus: string, pmid?: string) {
  return reportsFor(map, focus).find((r) => r.pmid === pmid);
}

export function findingsForReport(map: ReviewMap, focus: string, report: Report) {
  return groupFor(map, focus).findings.filter((id) => reportFor(map, id, report.pmid));
}

// Inspecting a shared publication must not silently jump to the first review in the dataset.
export function reportFocus(map: ReviewMap, focus: string, report: Report) {
  const matches = findingsForReport(map, focus, report);
  if (!matches.length) throw new Error('Unmapped report ' + report.pmid);
  return {
    focus: matches.includes(focus) ? focus : matches[0],
    reportId: report.pmid,
  };
}

export function normalizeReportFocus(map: ReviewMap, s: Selection): Selection {
  const current = reportFor(map, s.focus, s.reportId);
  return {
    ...s,
    reportId: current?.pmid,
    compareReports: hasReportMap(map, s.focus) ? s.compareReports : false,
  };
}

export const paperKey = (r: PrimaryPaper) =>
  'pmid' in r ? 'PMID:' + r.pmid : 'DOI:' + r.doi.toLowerCase();

export function differentArms(rows: { intervention: number; control: number }[]) {
  return rows.some(
    (row) => row.intervention !== rows[0].intervention || row.control !== rows[0].control,
  );
}

// Each column is a specific analysis. Identifiers are curated per publication.
// Arm counts, names and years are not identifiers for people or experiments.
export function reportCoverage<R extends PrimaryPaper>(rosters: ReportRoster<R>[]) {
  if (rosters.length < 2 || new Set(rosters.map((r) => r.url)).size !== rosters.length)
    throw new Error('Select distinct analysis rosters');
  type Occurrence = { roster: ReportRoster<R>; row: ReportRoster<R>['rows'][number] };
  const papers = new Map<string, { key: string; report: R; occurrences: Occurrence[] }>();
  for (const roster of rosters) {
    if (!roster.rows.length) throw new Error('Missing publication roster');
    for (const row of roster.rows) {
      const key = paperKey(row.report);
      const item = papers.get(key) ?? { key, report: row.report, occurrences: [] as Occurrence[] };
      if (item.occurrences.some((o) => o.roster === roster))
        throw new Error('Repeated publication within one roster: ' + key);
      item.occurrences.push({ roster, row });
      papers.set(key, item);
    }
  }
  const articles = Array.from(papers.values(), (item) => ({
    ...item,
    varies: differentArms(item.occurrences.map((o) => o.row)),
  }));
  const uses = rosters.reduce((n, r) => n + r.rows.length, 0);
  const shared = articles.filter((a) => a.occurrences.length > 1);
  const common = articles.filter((a) => a.occurrences.length === rosters.length);
  const different = shared.filter((a) => a.varies);
  return { articles, shared, common, different, uses, repeats: uses - articles.length };
}

export type CoverageItem = ReturnType<typeof reportCoverage>['articles'][number];

export function reportSets({ analyses: [a, b] }: ReviewMap) {
  const { articles, shared } = reportCoverage([a, b]);
  const only = (roster: Analysis) =>
    articles
      .filter((p) => p.occurrences.length === 1 && p.occurrences[0].roster === roster)
      .map((p) => p.report);
  return [
    { analyses: [a], reports: only(a) },
    { analyses: [a, b], reports: shared.map((p) => p.report) },
    { analyses: [b], reports: only(b) },
  ];
}
