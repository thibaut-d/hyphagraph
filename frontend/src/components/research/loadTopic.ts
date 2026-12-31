import { getEntity } from '../../api/entities';
import type { TopicRead } from '../../types/inference';
import { getInferenceForEntity, getTopicGraph } from '../../api/inferences';
import type { StudyEntry } from './studyReading';

// Resolve the canonical entity on every visit. The catalogue only lets us
// start the large read earlier, never substitute it for a different topic.
export async function loadTopic(topic: string, entry?: StudyEntry, graph = false) {
  const read: (id: string) => Promise<TopicRead> = graph ? getTopicGraph : getInferenceForEntity;
  const entityRequest = getEntity(encodeURIComponent(topic));
  const [entity, reading] = await Promise.all([
    entityRequest,
    entry ? read(entry.entity) : entityRequest.then(({ id }) => read(id)),
  ]);
  if (graph && (!('snapshot' in reading) || !/^[a-f0-9]{64}$/.test(reading.snapshot))) {
    throw new Error('Invalid graph snapshot');
  }
  if (reading.entity_id !== entity.id || (entry && entry.entity !== entity.id)) {
    throw new Error('Entity mismatch');
  }
  return { entity, reading };
}
