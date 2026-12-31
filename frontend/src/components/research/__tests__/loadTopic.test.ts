import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getEntity } from '../../../api/entities';
import { getInferenceForEntity, getTopicGraph } from '../../../api/inferences';
import { loadTopic } from '../loadTopic';
import { studyTopics } from '../studyReading';
import type { EntityRead } from '../../../types/entity';
import type { InferenceRead } from '../../../types/inference';

vi.mock('../../../api/entities', () => ({ getEntity: vi.fn() }));
vi.mock('../../../api/inferences', () => ({
  getInferenceForEntity: vi.fn(),
  getTopicGraph: vi.fn(),
}));
const entry = studyTopics().find((s) => s.slug === 'fibromyalgia')!;
const entity = { id: entry.entity, slug: entry.slug } as EntityRead;
const reading = { entity_id: entity.id } as InferenceRead;
const details = vi.mocked(getEntity);
const graph = vi.mocked(getInferenceForEntity);
beforeEach(() => {
  details.mockReset();
  graph.mockReset();
  vi.mocked(getTopicGraph).mockReset();
});

describe('First topic read', () => {
  it('only accepts a versioned overview for progressive navigation', async () => {
    details.mockResolvedValue(entity);
    const compact = {
      entity_id: entity.id,
      snapshot: 'a'.repeat(64),
      claim_inferences: [],
      relations_by_kind: {},
      study_rows: [],
    };
    vi.mocked(getTopicGraph)
      .mockResolvedValueOnce(compact)
      .mockResolvedValueOnce({ ...compact, snapshot: '' });
    await expect(loadTopic(entry.slug, entry, true)).resolves.toEqual({ entity, reading: compact });
    await expect(loadTopic(entry.slug, entry, true)).rejects.toThrow('Invalid graph snapshot');
    expect(graph).not.toHaveBeenCalled();
  });
  it.each([entry.slug, entry.entity])(
    'starts both requests and waits for identity confirmation for %s',
    async (key) => {
      let resolve!: (value: EntityRead) => void;
      details.mockReturnValueOnce(
        new Promise((r) => {
          resolve = r;
        }),
      );
      graph.mockResolvedValueOnce(reading);
      const request = loadTopic(key, entry);
      expect(details.mock.calls).toEqual([[key]]);
      expect(graph.mock.calls).toEqual([[entity.id]]);
      resolve(entity);
      await expect(request).resolves.toEqual({ entity, reading });
    },
  );
  it('resolves a non-catalogue topic before asking for the graph', async () => {
    details.mockResolvedValueOnce(entity);
    graph.mockResolvedValueOnce(reading);
    const request = loadTopic('unknown/key');
    expect(graph).not.toHaveBeenCalled();
    await expect(request).resolves.toEqual({ entity, reading });
    expect(details).toHaveBeenCalledWith('unknown%2Fkey');
    expect(graph.mock.calls).toEqual([[entity.id]]);
  });
  it.each(['entity', 'inference'])('rejects a mismatched %s response', async (side) => {
    details.mockResolvedValueOnce(side === 'entity' ? { ...entity, id: 'other' } : entity);
    graph.mockResolvedValueOnce(
      side === 'inference' ? { ...reading, entity_id: 'other' } : reading,
    );
    await expect(loadTopic(entry.slug, entry)).rejects.toThrow('Entity mismatch');
  });
  it.each(['entity', 'inference'])(
    'propagates %s failure and retries with fresh data',
    async (side) => {
      const failure = new Error(side);
      if (side === 'entity') details.mockRejectedValueOnce(failure);
      else graph.mockRejectedValueOnce(failure);
      details.mockResolvedValue(entity);
      graph.mockResolvedValue(reading);
      await expect(loadTopic(entry.slug, entry)).rejects.toBe(failure);
      await expect(loadTopic(entry.slug, entry)).resolves.toEqual({ entity, reading });
      expect(graph).toHaveBeenCalledTimes(2);
    },
  );
});
