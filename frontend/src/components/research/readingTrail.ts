import type { RelationRead } from '../../types/relation';
import type { ClaimParticipant } from '../../types/inference';

export function recordedText(value: unknown): string | undefined {
  return typeof value === 'string' ? value.trim() || undefined : undefined;
}

// A shared request carries the two frozen revisions, never fabricated graph roles.
export type PassageSource =
  | RelationRead
  | (Pick<
      RelationRead,
      'passage' | 'abstract_match' | 'transcription_ref' | 'scope' | 'evidence_context'
    > & { frozen: { source: string; relation: string } });

function boundRevision(
  relation: PassageSource,
  match: { source_revision_id: string; relation_revision_id: string },
) {
  if ('frozen' in relation)
    return (
      relation.frozen.source === match.source_revision_id &&
      relation.frozen.relation === match.relation_revision_id
    );
  return (
    relation.roles.length > 0 &&
    relation.roles.every((role) => role.relation_revision_id === match.relation_revision_id)
  );
}

export function assertionText(relation: PassageSource) {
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

function boundToImport(
  relation: PassageSource,
  match: { pmid: string; source_revision_id: string; relation_revision_id: string },
) {
  return (
    !relation.passage &&
    /^[1-9][0-9]{0,8}$/.test(match.pmid) &&
    !!match.source_revision_id &&
    !!match.relation_revision_id &&
    boundRevision(relation, match)
  );
}

export function transcriptionReference(relation: PassageSource) {
  const ref = relation.transcription_ref;
  if (
    !ref ||
    relation.abstract_match ||
    !boundToImport(relation, ref) ||
    !Number.isInteger(ref.line) ||
    ref.line < 1 ||
    !assertionText(relation) ||
    (ref.pmcid != null && !/^PMC[1-9][0-9]{0,8}$/.test(ref.pmcid))
  )
    return;
  const url = ref.pmcid
    ? 'https://pmc.ncbi.nlm.nih.gov/articles/' + ref.pmcid + '/'
    : 'https://pubmed.ncbi.nlm.nih.gov/' + ref.pmid + '/';
  return { ...ref, url };
}

export function articleUrl(pmcid?: string | null) {
  return pmcid ? 'https://pmc.ncbi.nlm.nih.gov/articles/' + pmcid + '/#' : '';
}

export function articleLocation(relation: PassageSource) {
  const ref = transcriptionReference(relation);
  const a = ref?.article;
  if (
    !ref?.pmcid ||
    ref.article_candidate != null ||
    ref.ambiguous ||
    !a ||
    !['paragraph', 'row', 'caption'].includes(a.kind) ||
    !/^[A-Za-z0-9._:-]+$/.test(a.block) ||
    ![a.document_sha256, a.excerpt_sha256].every((hash) => /^[a-f0-9]{64}$/.test(hash)) ||
    ![a.position, a.length].every((n) => Number.isSafeInteger(n) && n > 0) ||
    ![a.start, a.note_start].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    (a.column != null && (a.kind !== 'row' || !Number.isSafeInteger(a.column) || a.column < 1))
  )
    return;
  const text = Array.from((assertionText(relation) ?? '').replace(/\s+/gu, ' '));
  if (
    !a.excerpt ||
    a.note_start + a.length > text.length ||
    text.slice(a.note_start, a.note_start + a.length).join('') !== a.excerpt
  )
    return;
  return { ...a, ref, url: ref.url + '#' + a.block };
}

// Reuse only the assertion already present in this record. No extra document text.
export function abstractLocation(relation: PassageSource) {
  const match = relation.abstract_match;
  const text = assertionText(relation);
  if (
    !match ||
    !text ||
    !boundToImport(relation, match) ||
    !Number.isInteger(match.paragraph) ||
    match.paragraph < 1 ||
    !Number.isInteger(match.start) ||
    match.start < 0 ||
    match.end - match.start !== Array.from(text).length
  )
    return;
  const fragment = encodeURIComponent(text).replace(/-/g, '%2D');
  return {
    ...match,
    text,
    url: 'https://pubmed.ncbi.nlm.nih.gov/' + match.pmid + '/#abstract:~:text=' + fragment,
  };
}

export function originalPassage(relation: PassageSource) {
  const p = relation.passage;
  if (!p || !boundRevision(relation, p)) return;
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
