import {
  evidenceScopes,
  initialSelection,
  readings,
  type Corpus,
  type EvidenceScope,
  type Question,
  type Selection,
} from './model';
import { participants, project } from './projection';
import { reportFor } from './reportSets';

export interface SavedView {
  name: string;
  selection: Selection;
  // Older simulated saves only stored the selection. They never supply a filter.
  scope?: EvidenceScope;
  policy?: string;
}

function validReferences(q: Question, s: Selection) {
  // Validate identities across collapsed branches without changing the active evidence scope.
  const layout = { ...initialSelection(q), focus: s.focus };
  const nodes = new Set(project(q, 'allEvidence', layout).nodes.map((n) => n.id));
  const pins = new Set(nodes);
  if (q.reviewMap) {
    // Pins survive a change of finding, while the selected participant belongs to the focus.
    for (const { id, term } of q.branches) {
      nodes.add(term.name);
      pins.add('finding:' + term.name);
      for (const member of participants(q, id)) pins.add('finding:' + member.name);
    }
  } else if (!q.series) {
    for (const member of participants(q, s.focus)) nodes.add(member.name);
  }
  return (
    (s.node === undefined || nodes.has(s.node)) &&
    (s.participant === undefined ||
      (q.reviewMap && participants(q, s.focus).some((term) => term.name === s.participant))) &&
    s.pins.every((id) => pins.has(id))
  );
}

export function readViews(raw: string, corpus: Corpus, snapshot: string) {
  const values: unknown = JSON.parse(raw);
  if (!Array.isArray(values)) throw new Error('Invalid saved views');
  const names = new Set<string>();
  const items: SavedView[] = [];
  for (const entry of values as SavedView[]) {
    if (!entry?.selection) continue;
    const { name, selection: s, scope, policy } = entry;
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
      new Set(s.pins).size !== s.pins.length ||
      new Set(s.expanded).size !== s.expanded.length ||
      !validReferences(q, s) ||
      ![
        s.compareReports,
        s.resultOpen,
        s.outcomeOpen,
        s.isolateOutcome,
        s.showSources,
        s.list,
      ].every((v) => v === undefined || typeof v === 'boolean')
    )
      continue;
    names.add(name);
    items.push(entry);
  }
  // The picker must preserve the original bytes if even one row could not be restored.
  return { items, unavailable: values.length - items.length };
}
