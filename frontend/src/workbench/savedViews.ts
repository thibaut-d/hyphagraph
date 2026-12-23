import { evidenceScopes, readings, type Corpus, type EvidenceScope, type Selection } from './model';
import { reportFor } from './reportSets';

export interface SavedView {
  name: string;
  selection: Selection;
  // Older simulated saves only stored the selection. They never supply a filter.
  scope?: EvidenceScope;
  policy?: string;
}

export function readViews(raw: string, corpus: Corpus, snapshot: string): SavedView[] {
  const values: unknown = JSON.parse(raw);
  if (!Array.isArray(values)) throw new Error('Invalid saved views');
  const names = new Set<string>();
  for (const { name, selection: s, scope, policy } of values as SavedView[]) {
    const q = corpus.questions.find((item) => item.key === s.key);
    if (
      !q ||
      (q.series?.snapshot ?? corpus.snapshot) !== snapshot ||
      typeof name !== 'string' ||
      !name.trim() ||
      names.has(name) ||
      (scope !== undefined && !evidenceScopes.includes(scope)) ||
      (policy !== undefined && typeof policy !== 'string') ||
      (policy === undefined) !== (scope === undefined) ||
      !readings.includes(s.reading) ||
      (s.lastAnalysis !== undefined && !readings.slice(1).includes(s.lastAnalysis)) ||
      (s.reviewLayer !== undefined && !['reports', 'findings'].includes(s.reviewLayer)) ||
      !Number.isFinite(s.zoom) ||
      s.zoom < 0.7 ||
      s.zoom > 2 ||
      !q.assertions.some((a) => a.id === s.focus) ||
      (q.reviewMap && !q.reviewMap.groups.some((g) => g.findings.includes(s.focus))) ||
      (s.reportId !== undefined &&
        (!q.reviewMap || !reportFor(q.reviewMap, s.focus, s.reportId))) ||
      !Array.isArray(s.expanded) ||
      !s.expanded.every((id) => q.branches.some((b) => b.detail?.id === id)) ||
      !Array.isArray(s.pins) ||
      !s.pins.every((id) => typeof id === 'string') ||
      ![s.participant, s.node].every((v) => v === undefined || typeof v === 'string') ||
      ![
        s.compareReports,
        s.resultOpen,
        s.outcomeOpen,
        s.isolateOutcome,
        s.showSources,
        s.list,
      ].every((v) => v === undefined || typeof v === 'boolean')
    )
      throw new Error('Invalid saved view');
    names.add(name);
  }
  return values;
}
