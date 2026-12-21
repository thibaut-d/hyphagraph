import type { TopicRelations } from './model';

export function relationReading(map: TopicRelations, key: string) {
  const readings = [map.subject, ...map.branches, ...map.facets, map.unresolved];
  const matches = readings.filter((entry) => entry.title === key);
  if (matches.length !== 1) throw new Error('Unresolved or ambiguous map item: ' + key);
  return matches[0];
}
