import type { ClaimInference, InferenceRead } from '../../types/inference';
import type { ExplanationRead } from '../../api/explanations';

// Display filters never change the server's claim identity or scoring.
export function opposed(c: ClaimInference) {
  return (
    c.contested ||
    (c.supporting_count > 0 && c.contradicting_count > 0) ||
    (c.reviews_disagreeing ?? 0) > 0
  );
}
// Two measures may belong to the same contested group. Show its warning once.
export function sharedDivergence(
  results: { pin: { anchorOrigin?: string }; claim: ClaimInference }[],
) {
  return (
    results.length === 2 &&
    results.every(
      ({ pin, claim }) =>
        pin.anchorOrigin === 'publication_passage' &&
        claim.claim_id === results[0].claim.claim_id &&
        claim.source_count === 1 &&
        opposed(claim),
    )
  );
}

export function divergenceLabel(claim: ClaimInference, origin?: string) {
  return origin === 'publication_passage' && claim.source_count === 1
    ? 'study.singlePublicationDivergence'
    : 'study.divergence';
}

export function filterClaims(claims: ClaimInference[], context: string, conflicts: boolean) {
  return claims.filter(
    (c) =>
      (!context || c.participants.some((p) => p.entity_slug === context)) &&
      (!conflicts || opposed(c)),
  );
}

// Rejoin the full participant set with provenance only on exact IDs.
export function bindEvidence(
  reading: InferenceRead,
  claim: ClaimInference,
  explanation: ExplanationRead,
) {
  const ids = new Set(claim.relation_ids);
  const relations = Object.values(reading.relations_by_kind)
    .flat()
    .filter((r) => ids.has(r.id));
  const indexed = new Map(relations.map((r) => [r.id, r]));
  if (indexed.size !== relations.length) return null;
  const chain = new Map(explanation.source_chain.map((c) => [c.relation_id, c]));
  if (
    reading.entity_id !== explanation.entity_id ||
    claim.claim_id !== explanation.claim.claim_id ||
    ids.size !== claim.relation_ids.length ||
    ids.size !== chain.size ||
    chain.size !== explanation.source_chain.length ||
    explanation.claim.relation_ids.length !== ids.size ||
    new Set(explanation.claim.relation_ids).size !== ids.size ||
    explanation.claim.relation_ids.some((id) => !ids.has(id))
  )
    return null;
  const rows = [];
  for (const id of ids) {
    const relation = indexed.get(id),
      source = chain.get(id);
    if (!relation || !source || relation.source_id !== source.source_id) return null;
    rows.push({ relation, source });
  }
  return rows;
}
