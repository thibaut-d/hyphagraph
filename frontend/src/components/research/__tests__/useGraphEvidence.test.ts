import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getGraphEvidence } from '../../../api/inferences';
import type { ClaimInference, TopicGraphRead } from '../../../types/inference';
import type { RelationRead } from '../../../types/relation';
import { useGraphEvidence } from '../useGraphEvidence';

vi.mock('../../../api/inferences', () => ({ getGraphEvidence: vi.fn() }));
const fetchRows = vi.mocked(getGraphEvidence);
const graph = { entity_id: 'topic', snapshot: 'version' } as TopicGraphRead;
const [a, b, c] = ['a', 'b', 'c'].map(
  (id) => ({ claim_id: 'group-' + id, relation_ids: [id] }) as ClaimInference,
);
const response = (...ids: string[]) => ({
  snapshot: graph.snapshot,
  entity_id: graph.entity_id,
  rows: ids.map((id) => ({ id }) as RelationRead),
});

beforeEach(() => fetchRows.mockReset());

describe('Progressive evidence', () => {
  it('only requests the selected pair and ignores a late previous branch', async () => {
    let late!: (value: ReturnType<typeof response>) => void;
    fetchRows
      .mockReturnValueOnce(
        new Promise((resolve) => {
          late = resolve;
        }),
      )
      .mockResolvedValueOnce(response('a', 'c'));
    const hook = renderHook((second) => useGraphEvidence(graph, a, second), { initialProps: b });
    expect(fetchRows.mock.calls[0][1]).toEqual(['group-a', 'group-b']);
    hook.rerender(c);
    expect(fetchRows.mock.calls[0][2].aborted).toBe(true);
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    await act(async () => late(response('a', 'b')));
    expect(hook.result.current.data?.relations_by_kind.selected).toEqual(response('a', 'c').rows);
  });
  it('avoids extra requests on a full reading', () => {
    const full = { entity_id: 'topic', relations_by_kind: {} };
    const { result } = renderHook(() => useGraphEvidence(full, a));
    expect(result.current.data).toBe(full);
    expect(fetchRows).not.toHaveBeenCalled();
  });
  it.each([
    { ...response('a', 'b'), snapshot: 'old' },
    { ...response('a', 'b'), entity_id: 'other' },
    response('a', 'a'),
    response('a'),
    response('a', 'c'),
    response('a', 'b', 'c'),
  ])('does not present a stale or ambiguous join', async (value) => {
    fetchRows.mockResolvedValueOnce(value);
    const { result } = renderHook(() => useGraphEvidence(graph, a, b));
    await waitFor(() => expect(result.current.stale).toBe(true));
    expect(result.current.data).toBeNull();
  });
  it('distinguishes a stale snapshot from a retriable failure', async () => {
    fetchRows
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(
        Object.assign(new Error('changed'), { context: { reload_graph: true } }),
      );
    const { result } = renderHook(() => useGraphEvidence(graph, a, a));
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.stale).toBe(false);
    expect(fetchRows.mock.calls[0][1]).toEqual(['group-a']);
    await act(async () => result.current.reload());
    await waitFor(() => expect(result.current.stale).toBe(true));
  });
});
