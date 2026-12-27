import type { RelationRead } from '../../types/relation';
import type { SourceRead } from '../../types/source';
import { physicianSelection } from './physicianLinks';
import { selectedRelation } from './readingTrail';

// Keep only the public physician selection. Neither a return URL nor the document
// search box, source content or any other location state travels with the link.
export function physicianQuery(search: string) {
  const params = new URLSearchParams(search);
  if (params.get('mode') !== 'physician' || !/^[\w-]+$/.test(params.get('topic') ?? '')) return;
  const query = new URLSearchParams();
  const keys = [
    'mode',
    'topic',
    'context',
    'q',
    'claim',
    'relation',
    ...Object.keys(physicianSelection(params)),
  ];
  for (const [key, value] of params) {
    if (keys.includes(key) && !query.has(key)) query.set(key, value);
  }
  return query.toString();
}

export function guidanceReturn(
  state: unknown,
  source: SourceRead,
  relations: RelationRead[],
  highlightedId: string | null,
) {
  if (!state || typeof state !== 'object' || !('guidance' in state)) return;
  const origin = state.guidance;
  if (
    !origin ||
    typeof origin !== 'object' ||
    !('source' in origin) ||
    origin.source !== source.id ||
    !('relation' in origin) ||
    !highlightedId ||
    origin.relation !== highlightedId ||
    !('query' in origin) ||
    typeof origin.query !== 'string' ||
    source.status !== 'confirmed' ||
    selectedRelation(relations, source.id, highlightedId)?.status !== 'confirmed'
  )
    return;
  const query = physicianQuery(origin.query);
  if (query && query === origin.query)
    return { to: '/?' + query, state: { guidanceFocus: highlightedId } };
}
