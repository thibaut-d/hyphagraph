import type { ClaimInference, ClaimParticipant, InferenceRead } from '../../types/inference';
import { uniqueBranches, type Branch } from './neighbours';
import { opposed } from './researchSelection';

export interface TopicNode {
  key: string;
  member: ClaimParticipant;
  groups: Branch[];
  disputed: boolean;
  conflict: boolean;
}

function membersOf({ claim, relation }: Branch) {
  return claim.participants.filter((p) =>
    relation.roles.some((r) => r.entity_id === p.entity_id && r.role_type === p.role_type),
  );
}

function eligibleBranches(reading: InferenceRead, matches: ClaimInference[]) {
  const ids = new Set<string>();
  const ambiguous = new Set<string>();
  for (const claim of reading.claim_inferences ?? []) {
    if (ids.has(claim.claim_id)) ambiguous.add(claim.claim_id);
    ids.add(claim.claim_id);
  }
  const scope = new Set(matches);
  return uniqueBranches(reading, reading.claim_inferences ?? []).filter(
    ({ claim, relation }) =>
      scope.has(claim) &&
      !ambiguous.has(claim.claim_id) &&
      !!relation.source_id &&
      relation.roles.some((r) => r.entity_id === reading.entity_id),
  );
}

// Each visible path has an actual relation containing the subject, context and role.
export function topicGraph(
  reading: InferenceRead,
  matches: ClaimInference[],
  context: string,
  flagged: Set<string>,
) {
  const nodes = new Map<string, TopicNode>();
  const included = new Set<string>();
  const groups = new Map<string, Set<string>>();
  const branches = eligibleBranches(reading, matches);
  for (const branch of branches) {
    const { claim } = branch;
    const members = membersOf(branch);
    if (context && !members.some((p) => p.entity_slug === context)) continue;
    for (const member of members) {
      if (member.entity_id === reading.entity_id || (context && member.entity_slug === context))
        continue;
      const key = member.role_type + ':' + member.entity_id;
      if (!nodes.has(key)) {
        nodes.set(key, { key, member, groups: [], disputed: false, conflict: false });
        groups.set(key, new Set());
      }
      const seen = groups.get(key)!;
      if (seen.has(claim.claim_id)) continue;
      seen.add(claim.claim_id);
      included.add(claim.claim_id);
      const node = nodes.get(key)!;
      node.groups.push(branch);
      node.disputed ||= opposed(claim);
      node.conflict ||= claim.relation_ids.some((id) => flagged.has(id));
    }
  }
  // Frequent routes first, preserving the API order on ties. Groups can occur
  // under several roles, so the overall total cannot be a sum of node counts.
  return {
    nodes: Array.from(nodes.values()).sort((a, b) => b.groups.length - a.groups.length),
    outside: matches.length - included.size,
    branches,
  };
}

export function graphView(params: URLSearchParams) {
  return !params.has('outcome') && params.get('view') !== 'list';
}

export function clearNode(params: URLSearchParams) {
  for (const key of ['node', 'nodeRole', 'groupPage']) params.delete(key);
}

// Only a visible group can start a lead. Keep mixed/context-only groups
// accessible for inspection without proposing them as research findings.
export function visibleLead(
  branches: Branch[],
  groups: Branch[],
  member: ClaimParticipant,
  context: string,
) {
  for (const start of groups) {
    const via = context ? membersOf(start).find((p) => p.entity_slug === context) : member;
    if (!via) continue;
    const pair = linkedFinding(branches, start, via.entity_id);
    if (pair) return { ...pair, start, via };
  }
}

// The reader still checks both source chains. Only the user can keep a result
// or write a question.
export function linkedFinding(branches: Branch[], start: Branch, via: string) {
  const isFinding = ({ claim }: Branch) => claim.finding_count > 0 && claim.context_count === 0;
  if (!isFinding(start)) return;
  const left = membersOf(start);
  if (!left.some((p) => p.entity_id === via)) return;
  for (const other of branches) {
    if (other.claim.claim_id === start.claim.claim_id || !isFinding(other)) continue;
    const right = membersOf(other);
    if (!right.some((p) => p.entity_id === via)) continue;
    // Name what actually differs, keeping the same role on either side.
    for (const first of left) {
      if (right.some((p) => p.entity_id === first.entity_id)) continue;
      const second = right.find(
        (p) => p.role_type === first.role_type && !left.some((q) => q.entity_id === p.entity_id),
      );
      if (second) return { first, second, relation: other.relation };
    }
  }
}
