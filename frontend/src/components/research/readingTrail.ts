import type { RelationRead } from '../../types/relation';
import type { ClaimParticipant } from '../../types/inference';

export function recordedText(value: unknown): string | undefined {
  return typeof value === 'string' ? value.trim() || undefined : undefined;
}

export function assertionText(relation: RelationRead) {
  return recordedText(relation.evidence_context?.assertion_text);
}

export function publicationUrl(value: unknown) {
  const url = recordedText(value);
  if (!url || !/^https?:\/\//i.test(url)) return;
  try {
    const parsed = new URL(url);
    if (!parsed.username && !parsed.password) return parsed.href;
  } catch {
    // Invalid metadata is still available in the record, never as an active link.
    return;
  }
}

// Carry only the route and display labels. Reload the evidence from the record APIs.
export interface ReadingTrail {
  query: string;
  sourceId: string;
  focusId?: string;
  members: ClaimParticipant[];
}

export function readingTrail(state: unknown, sourceId: string): ReadingTrail | undefined {
  if (!state || typeof state !== 'object' || !('reading' in state)) return;
  const trail = state.reading as ReadingTrail | null;
  if (
    trail?.sourceId !== sourceId ||
    typeof trail.query !== 'string' ||
    !Array.isArray(trail.members)
  )
    return;
  const params = new URLSearchParams(trail.query);
  if (!params.get('topic') || (!params.get('claim') && params.get('work') !== '1')) return;
  return trail;
}

export function originalPassage(relation: RelationRead) {
  const p = relation.passage;
  if (
    !p ||
    !relation.roles.length ||
    !relation.roles.every((role) => role.relation_revision_id === p.relation_revision_id)
  )
    return;
  const url = publicationUrl(p.url);
  if (!url?.startsWith('https://') || new URL(url).hash !== '#' + p.block) return;
  return p;
}

export function selectionPath(trail: ReadingTrail) {
  return { pathname: '/', search: '?' + new URLSearchParams(trail.query).toString() };
}

export function selectedRelation(relations: RelationRead[], sourceId: string, focusId?: string) {
  if (!focusId) return;
  const matches = relations.filter((r) => r.id === focusId && r.source_id === sourceId);
  return matches.length === 1 ? matches[0] : undefined;
}

export const roleKeys: Record<string, string> = {
  agent: 'roleAgent',
  condition: 'roleCondition',
  target: 'roleTarget',
  control_group: 'roleControl',
  outcome: 'roleOutcome',
  population: 'rolePopulation',
  subject: 'roleSubject',
  object: 'roleObject',
};
