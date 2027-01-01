import { physicianSelection } from './physicianLinks';
import { keys } from './questionOrder';

export const documentFilters = [
  'refSite',
  'refArea',
  'refKind',
  'refYear',
  'refSearch',
  'refLimit',
  'refOpen',
];
const listKeys = [...Object.values(keys('clinical')), ...Object.values(keys('study'))];
export function listSelection(params: URLSearchParams) {
  const filters: Record<string, string> = {};
  for (const key of listKeys) {
    const value = params.get(key);
    if (value) filters[key] = value;
  }
  return filters;
}

// Changing a list control can also reorder the existing search parameters.
// Neither operation should restart a search while the user is still typing.
export function searchRouteKey(params: URLSearchParams) {
  const route = new URLSearchParams(params);
  for (const key of listKeys) route.delete(key);
  route.sort();
  return route.toString();
}

// An empty catalog keeps the catalogue open. q is a separate concept search.
export function discoverySelection(params: URLSearchParams): Record<string, string> {
  const selection: Record<string, string> = {};
  for (const key of ['area', 'goal', 'first', 'facet', 'subject', 'catalog']) {
    const value = params.get(key);
    if (value === null || (key !== 'catalog' && !value)) continue;
    if (key === 'first' && value !== 'need') continue;
    selection[key] = value;
  }
  if (selection.goal === 'guidance') {
    for (const key of documentFilters) {
      const value = params.get(key);
      if (value) selection[key] = value;
    }
  }
  return { ...selection, ...listSelection(params) };
}

export function discoveryOrigin(params: URLSearchParams) {
  const selection = discoverySelection(params);
  if (!Object.keys(selection).length) return;
  const q = params.get('q');
  return { ...(q ? { q } : {}), ...selection };
}

export function hasPracticeOrigin(params: URLSearchParams) {
  return params.get('goal') === 'practice' && !!params.get('area') && !!params.get('facet');
}

// A study reached from a practice card is a detour. Its public URL identifies
// the card, while the originating list and its scroll key stay in router state.
export function clinicalListOrigin(
  params: URLSearchParams,
  state?: { clinicalList?: unknown; clinicalSource?: unknown } | null,
) {
  if (
    params.get('mode') !== 'physician' ||
    !hasPracticeOrigin(params) ||
    typeof state?.clinicalList !== 'string'
  )
    return;
  const list = new URLSearchParams(state.clinicalList);
  if (
    list.get('mode') !== 'physician' ||
    list.has('topic') ||
    list.get('facet') === params.get('facet')
  )
    return;
  const q = list.get('q');
  return {
    clinicalList: new URLSearchParams({
      mode: 'physician',
      ...(q ? { q } : {}),
      ...discoverySelection(list),
    }).toString(),
    ...(typeof state.clinicalSource === 'string' ? { clinicalSource: state.clinicalSource } : {}),
  };
}

// Keep the public reading in place when changing space or exploring a branch.
// In particular, a private work or review URL must not become a discovery link.
export function publicReadingParams(params: URLSearchParams) {
  const selection = discoverySelection(params);
  if (!Object.keys(selection).length) return new URLSearchParams(params);
  const keys = [
    ...Object.keys(selection),
    ...Object.keys(physicianSelection(params)),
    'q',
    'mode',
    'topic',
    'context',
    'opposed',
    'view',
    'node',
    'nodeRole',
    'groupPage',
    'claim',
    'relation',
    'outcome',
    'via',
    'branch',
    'layer',
    'against',
    'panel',
  ];
  const next = new URLSearchParams();
  for (const [key, value] of params) {
    if (keys.includes(key) && !next.has(key)) next.set(key, value);
  }
  return next;
}
