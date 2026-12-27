import { getEntity } from '../../api/entities';
import { getInferenceForEntity } from '../../api/inferences';
import type { StudyEntry } from './studyReading';

// Resolve the canonical entity on every visit. The catalogue only lets us
// start the large read earlier, never substitute it for a different topic.
export async function loadTopic(topic: string, entry?: StudyEntry) {
  const entityRequest = getEntity(encodeURIComponent(topic));
  const [entity, reading] = await Promise.all([
    entityRequest,
    entry
      ? getInferenceForEntity(entry.entity)
      : entityRequest.then(({ id }) => getInferenceForEntity(id)),
  ]);
  if (reading.entity_id !== entity.id || (entry && entry.entity !== entity.id)) {
    throw new Error('Entity mismatch');
  }
  return { entity, reading };
}
