import type { Question } from '../../api/researchQuestions';
import type { ClaimInference, InferenceRead } from '../../types/inference';
import type { RelationRead } from '../../types/relation';

export function restoredPath(params: URLSearchParams, q: Question) {
  if (q.changed) return;
  const [a, b] = q.evidence;
  const next = graphSelection(
    new URLSearchParams(),
    a.pin.claim,
    a.pin.relation,
    q.via,
    b.pin.relation,
  );
  next.set('topic', params.get('topic') ?? '');
  return next;
}

export interface Branch {
  claim: ClaimInference;
  relation: RelationRead;
}

// A row must resolve to one relation and one claim before it can form an edge.
export function uniqueBranches(reading: InferenceRead, claims: ClaimInference[]) {
  const indexed = new Map<string, RelationRead | null>();
  for (const r of Object.values(reading.relations_by_kind).flat()) {
    indexed.set(r.id, indexed.has(r.id) ? null : r);
  }
  const eligible = new Map<string, Branch | null>();
  for (const claim of claims) {
    for (const id of claim.relation_ids) {
      const relation = indexed.get(id);
      if (!relation) continue;
      eligible.set(id, eligible.has(id) ? null : { claim, relation });
    }
  }
  return Array.from(eligible.values()).filter((b): b is Branch => b !== null);
}

// Only recorded roles establish membership. Pooled participants and free-text
// comparators are not edges.
export function neighbours(
  reading: InferenceRead,
  claims: ClaimInference[],
  current: RelationRead,
  via: string,
): Branch[] {
  const hasNode = (r: RelationRead) => r.roles.some((role) => role.entity_id === via);
  if (!via || !hasNode(current)) return [];
  // Show different participant sets before repetitions, preserving API order
  // within each tier. No ordering by result, weight, or strength of evidence.
  const signature = (r: RelationRead) =>
    JSON.stringify(r.roles.map((role) => [role.entity_id, role.role_type]).sort());
  const seen = new Set([signature(current)]);
  const distinct: Branch[] = [],
    repeated: Branch[] = [];
  for (const branch of uniqueBranches(reading, claims)) {
    if (branch.relation.id === current.id || !hasNode(branch.relation)) continue;
    const key = signature(branch.relation);
    (seen.has(key) ? repeated : distinct).push(branch);
    seen.add(key);
  }
  return [...distinct, ...repeated];
}

export function graphSelection(
  params: URLSearchParams,
  claimId: string,
  relationId: string,
  via?: string,
  branchId?: string,
) {
  const next = new URLSearchParams(params);
  for (const key of ['layer', 'panel', 'against', 'via', 'branch']) next.delete(key);
  next.set('claim', claimId);
  next.set('relation', relationId);
  if (via) next.set('via', via);
  if (via && branchId) next.set('branch', branchId);
  return next;
}
