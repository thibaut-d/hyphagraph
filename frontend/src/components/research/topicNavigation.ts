import { discoverySelection } from './discoveryLinks';

export function focusQuestionPart(id: string, openPassage = false) {
  const part = document.getElementById(id);
  // A reader may have closed this passage since its last selection.
  const passage = openPassage && part?.querySelector('details');
  if (passage) passage.open = true;
  part?.focus({ preventScroll: true });
  part?.scrollIntoView?.({ block: 'start' });
}

// Only the public topic filters survive a detour through the concept record.
// A selected result, private graph or editorial task has its own return path.
export function topicQuery(topic: string, params: URLSearchParams) {
  const q = params.get('q');
  const query = new URLSearchParams({ topic, ...(q ? { q } : {}), ...discoverySelection(params) });
  for (const key of ['context', 'opposed', 'view', 'node', 'nodeRole', 'groupPage']) {
    const value = params.get(key);
    if (value) query.set(key, value);
  }
  return query.toString();
}

export function topicReturn(state: unknown, entityRef: string) {
  if (!state || typeof state !== 'object' || !('researchTopic' in state)) return;
  if (typeof state.researchTopic !== 'string') return;
  const params = new URLSearchParams(state.researchTopic);
  if (params.get('topic') !== entityRef) return;
  return '/?' + topicQuery(entityRef, params);
}
