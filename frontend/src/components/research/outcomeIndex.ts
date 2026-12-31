import type { ClaimInference, ClaimParticipant, InferenceRead } from '../../types/inference';
import type { RelationRead } from '../../types/relation';
import {
  originalPassage,
  abstractLocation,
  articleLocation,
  transcriptionReference,
} from './readingTrail';
import { opposed } from './researchSelection';

export interface OutcomeRow {
  key: string;
  kind: string;
  target: ClaimParticipant;
  groups: {
    claim: ClaimInference;
    located: RelationRead[];
    abstracts: RelationRead[];
    articles: RelationRead[];
    transcript?: RelationRead;
    conflict: boolean;
  }[];
  sources: Set<string>;
  findings: number;
  disputed: boolean;
  conflict: boolean;
}

// Navigation only. A shared target does not make the estimates comparable.
// Keep combinations, other roles, context-only claims and ambiguous joins in the full list.
export function outcomeIndex(
  reading: InferenceRead,
  matches: ClaimInference[],
  topic: string,
  context: string,
) {
  if (!context || context === topic) return [];
  const relations = new Map<string, RelationRead | null>();
  for (const r of Object.values(reading.relations_by_kind).flat())
    relations.set(r.id, relations.has(r.id) ? null : r);

  const index = new Map<string, OutcomeRow>();
  for (const claim of matches) {
    const { participants, relation_ids: ids, kind } = claim;
    if (participants.length !== 3 || !claim.finding_count || ids.length !== new Set(ids).size)
      continue;
    const agent = participants.find((p) => p.role_type === 'agent');
    const condition = participants.find((p) => p.role_type === 'condition');
    const target = participants.find((p) => p.role_type === 'target' || p.role_type === 'outcome');
    if (!target?.entity_slug || !agent || !condition) continue;
    if (
      !(
        (agent.entity_slug === topic && condition.entity_slug === context) ||
        (agent.entity_slug === context && condition.entity_slug === topic)
      )
    )
      continue;
    const records = ids
      .map((id) => relations.get(id))
      .filter((r): r is RelationRead => !!r?.source_id);
    if (
      !records.length ||
      records.length !== ids.length ||
      records.length !== claim.finding_count + claim.context_count ||
      new Set(records.map((r) => r.source_id)).size !== claim.source_count
    )
      continue;

    const key = [agent.entity_slug, kind, target.role_type, target.entity_slug].join('/');
    const row: OutcomeRow = index.get(key) ?? {
      key,
      kind,
      target,
      groups: [],
      sources: new Set<string>(),
      findings: 0,
      disputed: false,
      conflict: false,
    };
    const located = records.filter((r) => originalPassage(r));
    const conflict = records.some((r) => r.passage?.assessment === 'conflict');
    const abstracts = records.filter((r) => abstractLocation(r));
    const articles = records.filter((r) => articleLocation(r));
    const transcript = records.find((r) => transcriptionReference(r) && !articles.includes(r));
    row.groups.push({ claim, located, conflict, abstracts, articles, transcript });
    for (const r of records) row.sources.add(r.source_id);
    row.findings += claim.finding_count;
    row.disputed ||= opposed(claim);
    row.conflict ||= conflict;
    index.set(key, row);
  }
  for (const row of index.values()) {
    row.groups.sort(
      (a, b) =>
        b.located.length - a.located.length ||
        Number(b.claim.comparator_category === 'placebo') -
          Number(a.claim.comparator_category === 'placebo') ||
        b.claim.source_count - a.claim.source_count,
    );
  }
  return [...index.values()].sort(
    (a, b) =>
      Number(!!b.groups[0].located.length) - Number(!!a.groups[0].located.length) ||
      b.sources.size - a.sources.size ||
      b.findings - a.findings,
  );
}
