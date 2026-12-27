import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getExplanation, type ExplanationRead } from '../../api/explanations';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import type { ClaimInference, InferenceRead } from '../../types/inference';
import { neighbours } from './neighbours';

export interface ExplanationRequest {
  data: ExplanationRead | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

// Resolve both ends in the current reading before either explanation returns.
// Never use a branch ID from the URL as a claim ID or fetch all neighbours.
export function useLeadBranch(
  reading: InferenceRead,
  matches: ClaimInference[],
  claim: ClaimInference,
  primary: ExplanationRequest,
) {
  const [params] = useSearchParams();
  const layer = params.get('layer');
  const via = layer === 'sources' || layer === 'compare' ? '' : (params.get('via') ?? '');
  // bindEvidence preserves relation_ids order, including for URLs without an explicit relation.
  const id = params.get('relation') ?? claim.relation_ids[0];
  const branch = params.get('branch');
  const choices = useMemo(() => {
    if (!via || !id || !claim.relation_ids.includes(id)) return [];
    const roots = Object.values(reading.relations_by_kind)
      .flat()
      .filter((row) => row.id === id);
    return roots.length === 1 ? neighbours(reading, matches, roots[0], via) : [];
  }, [reading, matches, claim, id, via]);
  const selected = choices.find((item) => item.relation.id === branch);
  const target = selected?.claim;
  const [attempt, retry] = useState(0);
  const selection = useMemo(() => ({ reading, target, attempt }), [reading, target, attempt]);
  const secondary = useAsyncResource({
    enabled: !!target && target !== claim,
    deps: [selection],
    load: async () => {
      if (!target) throw new Error('Missing selected branch');
      const explanation = await getExplanation(reading.entity_id, target.claim_id);
      if (!explanation) throw new Error('Empty branch explanation');
      return { selection, explanation };
    },
  });
  // An old response can still be present during a URL change. Match the
  // request identity first, then verify the returned source chain in Neighbour.
  const data = secondary.data?.selection === selection ? secondary.data.explanation : null;
  const request: ExplanationRequest =
    target === claim
      ? primary
      : {
          data,
          loading: secondary.loading || (!data && !secondary.error),
          error: secondary.error,
          // Use the effect's cancellation guard for retries as well as navigation.
          reload: async () => retry((n) => n + 1),
        };
  return { choices, selected, request };
}
