import { useEffect, useMemo, useState } from 'react';
import { getGraphEvidence } from '../../api/inferences';
import type { ClaimInference, InferenceRead, TopicRead } from '../../types/inference';

type Result = { data: InferenceRead | null; error: string | null; stale: boolean };
const waiting: Result = { data: null, error: null, stale: false };

// Fetch only the group(s) already resolved from visible graph edges. Keep this
// request parallel to both explanations and never reuse a previous pair's rows.
export function useGraphEvidence(
  reading: TopicRead,
  claim: ClaimInference,
  other?: ClaimInference,
) {
  const [attempt, retry] = useState(0);
  const target = useMemo(
    () => ({ reading, claim, other, attempt }),
    [reading, claim, other, attempt],
  );
  const [result, setResult] = useState<{ target: typeof target; value: Result }>();
  useEffect(() => {
    if (!('snapshot' in reading)) return;
    const controller = new AbortController();
    const claims = other && other !== claim ? [claim, other] : [claim];
    const ids = new Set(claims.flatMap((c) => c.relation_ids));
    const finish = (value: Result) => {
      if (!controller.signal.aborted) setResult({ target, value });
    };
    getGraphEvidence(
      reading,
      claims.map((c) => c.claim_id),
      controller.signal,
    ).then(
      ({ snapshot, entity_id, rows }) => {
        if (
          snapshot !== reading.snapshot ||
          entity_id !== reading.entity_id ||
          !Array.isArray(rows) ||
          rows.length !== ids.size ||
          !rows.every((r) => r && ids.delete(r.id))
        ) {
          finish({ ...waiting, stale: true });
          return;
        }
        finish({ ...waiting, data: { entity_id, relations_by_kind: { selected: rows } } });
      },
      (error: unknown) => {
        const stale =
          error instanceof Error &&
          (('statusCode' in error && (error.statusCode === 409 || error.statusCode === 404)) ||
            ('context' in error &&
              typeof error.context === 'object' &&
              error.context !== null &&
              'reload_graph' in error.context &&
              error.context.reload_graph === true));
        finish({ ...waiting, stale, error: 'evidence' });
      },
    );
    return () => controller.abort();
  }, [target, reading, claim, other]);

  const value = !('snapshot' in reading)
    ? { ...waiting, data: reading }
    : result?.target === target
      ? result.value
      : waiting;
  return {
    ...value,
    loading: !value.data && !value.error && !value.stale,
    reload: async () => retry((n) => n + 1),
  };
}
