import { physicianSelection } from './physicianLinks';
import { keys } from './questionOrder';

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
  for (const key of ['area', 'goal', 'first', 'facet', 'catalog']) {
    const value = params.get(key);
    if (value === null || (key !== 'catalog' && !value)) continue;
    if (key === 'first' && value !== 'need') continue;
    selection[key] = value;
  }
  return { ...selection, ...listSelection(params) };
}

export function discoveryOrigin(params: URLSearchParams) {
  const selection = discoverySelection(params);
  if (!Object.keys(selection).length) return;
  const q = params.get('q');
  return { ...(q ? { q } : {}), ...selection };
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
