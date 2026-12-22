import {
  activeBranches,
  eligible,
  readingState,
  isExpanded,
  type Question,
  type Selection,
  type EvidenceScope,
  type Term,
} from './model';
import { groupFor } from './reportSets';
import { measurement, sameMeasure } from './measurements';

export interface GraphNode extends Term {
  id: string;
  assertion: string;
  column: number;
  row: number;
}
export interface GraphLink {
  id: string;
  from: string;
  to: string;
  caption: string;
  assertion: string;
}
export interface Projection {
  nodes: GraphNode[];
  links: GraphLink[];
  omitted: string[];
}
export type Translate = (key: string) => string;

// Layout and selection of the supplied projection, never inference or grading.
export function project(q: Question, evidenceScope: EvidenceScope, s: Selection): Projection {
  const nodes: GraphNode[] = [],
    links: GraphLink[] = [],
    omitted: string[] = [];
  const root = q.rootId ?? q.assertions[0].id;
  if (
    readingState(q, evidenceScope) !== 'ready' ||
    !eligible(q, evidenceScope).some((a) => a.id === root)
  )
    return { nodes, links, omitted: q.assertions.map((a) => a.id) };
  const add = (from: string, to: string, caption: string, assertion: string) =>
    links.push({ id: from + '-' + to, from, to, caption, assertion });
  const groups =
    q.reviewMap && (s.isolateOutcome ? [groupFor(q.reviewMap, s.focus)] : q.reviewMap.groups);
  const series = q.series && sameMeasure(q, s.focus);
  const contextId = series ? series[0].id : groups ? groups[0].findings[0] : root;
  q.conditions.forEach((c, i) => {
    nodes.push({ ...c, id: c.name, column: 0, row: i, assertion: contextId });
    add(c.name, 'junction', q.reviewMap || series ? c.role : q.operator, contextId);
  });
  if (series) {
    const { measure } = measurement(q, s.focus);
    nodes.push({
      id: 'junction',
      name: measure.label,
      role: q.junction,
      column: 1,
      row: 0,
      assertion: contextId,
    });
    series.forEach(({ id }, row) => {
      const { observation } = measurement(q, id);
      nodes.push({
        id: observation.protocol,
        name: observation.protocol,
        role: 'testProtocolRole',
        column: 2,
        row,
        assertion: id,
      });
      add('junction', observation.protocol, q.predicate, id);
    });
    for (const a of q.assertions) if (!series.includes(a)) omitted.push(a.id);
    return { nodes, links, omitted };
  }
  if (q.reviewMap && groups) {
    const map = q.reviewMap;
    nodes.push({
      id: 'junction',
      name: q.scope,
      role: 'comparisonContext',
      column: 1,
      row: 0,
      assertion: contextId,
    });
    // Keep parallel estimates identifiable even when they share both endpoints.
    groups.forEach((g, row) => {
      nodes.push({
        id: g.label,
        name: g.label,
        role: 'outcome',
        column: 2,
        row,
        assertion: g.findings[0],
      });
      for (const id of g.findings) {
        links.push({
          id: 'junction-' + id,
          from: 'junction',
          to: g.label,
          caption: 'finding',
          assertion: id,
        });
      }
    });
    for (const g of map.groups) if (!groups.includes(g)) omitted.push(...g.findings);
    return { nodes, links, omitted };
  }
  nodes.push({
    id: 'junction',
    role: q.junction,
    name: q.predicate,
    column: 1,
    row: 0,
    assertion: root,
  });
  activeBranches(q, evidenceScope).forEach(({ id, term, detail }, row) => {
    nodes.push({ ...term, id: term.name, column: 2, row, assertion: id });
    add('junction', term.name, term.role, id);
    if (!detail) return;
    if (!isExpanded(s, detail.id)) {
      omitted.push(detail.id);
      return;
    }
    nodes.push({ ...detail.term, id: detail.id, column: 3, row, assertion: detail.id });
    add(term.name, detail.id, detail.term.role, detail.id);
  });
  return { nodes, links, omitted };
}

export function participants(q: Question, id: string): Term[] {
  if (q.membership) return q.membership[id] ?? [];
  if (q.series) {
    const { measure, observation } = measurement(q, id);
    return [
      ...q.conditions,
      { role: q.junction, name: measure.label },
      { role: 'testProtocolRole', name: observation.protocol },
    ];
  }
  const result: Term[] = [];
  const root = q.assertions[0].id;
  const record = q.assertions.find((a) => a.id === id);
  // The byline belongs to provenance. Only roles of the actual finding go inside its contour.
  if (q.reviewMap && record?.estimate) {
    return [
      ...q.reviewMap.context,
      ...q.conditions,
      { role: 'outcome', name: record.estimate.outcome },
    ];
  }
  const member = record?.duplicateOf ?? id;
  if (member === root || record?.kind === 'finding' || q.branches.some((b) => b.id === member))
    result.push(...q.conditions);
  for (const b of q.branches) {
    if (b.id === member || b.detail?.id === member) result.push(b.term);
    if (b.detail?.id === member) result.push(b.detail.term);
  }
  return result;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
export const canvasWidth = 960;
export const cardWidth = 204;
export const cardHeight = 114;
export const contour = { x: 12, y: 14, width: 936, height: 210 };
export function layoutMembers(count: number): Rect[] {
  const step = Math.min(226, 880 / count);
  return Array.from({ length: count }, (_, i) => ({
    x: canvasWidth / 2 + step * (i - (count - 1) / 2) - cardWidth / 2,
    y: 77,
    width: cardWidth,
    height: cardHeight,
  }));
}
// The cubic segments stay between an outer rectangle and an inner safe rectangle.
// All role labels are contained by the cards. Other cards must clear even the outer box.
export function canEnclose(members: Rect[], others: Rect[]) {
  const { x, y, width, height } = contour;
  return (
    members.length > 0 &&
    members.every(
      (m, i) =>
        m.x >= x + 24 &&
        m.y >= y + 24 &&
        m.x + m.width <= x + width - 24 &&
        m.y + m.height <= y + height - 24 &&
        members.slice(i + 1).every((n) => m.x + m.width < n.x || n.x + n.width < m.x),
    ) &&
    others.every(
      (m) => m.x + m.width < x || m.x > x + width || m.y + m.height < y || m.y > y + height,
    )
  );
}
