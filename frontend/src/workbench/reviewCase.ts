import {
  evidenceFor,
  type DraftReview,
  type EvidenceScope,
  type Pair,
  type Question,
  type Revision,
} from './model';

export function actionLabel(action: Revision['action']) {
  return ['accept', 'reject', 'keep'].includes(action)
    ? 'exportAction_' + action
    : 'recorded_' + action;
}

export function latest(events: Revision[], id: string) {
  const revisions = events.filter((event) => event.id === id);
  return revisions[revisions.length - 1];
}

export function unresolved(events: Revision[], item: Pair) {
  const event = latest(events, item.id);
  return !event || event.action === 'defer' || event.action === 'undo';
}

// This is a read model for supplied alignments, not a matcher. R-only findings
// must not contribute to any of the six pair categories.
export function reviewRows(q: Question, review: DraftReview, scope: EvidenceScope) {
  const rows = review.items.map((item) => {
    const assertion = evidenceFor(q, item.id);
    const branch = q.branches.find((b) => b.id === item.id);
    if (!branch || !assertion.estimate) throw new Error('Unbound review finding ' + item.id);
    return {
      item,
      source: assertion.source,
      estimate: assertion.estimate,
      author: branch.term.name,
      policy: assertion.policy[scope],
    };
  });
  const eligible = rows.filter((r) => r.policy.status === 'include');
  const matches = eligible.filter((r) => r.item.match !== 'gap');
  return {
    manual: eligible.filter((r) => r.item.human),
    differences: matches
      .filter((r) => r.item.match !== 'exact')
      .sort((a, b) => Number(!!b.item.critical) - Number(!!a.item.critical)),
    agreements: matches.filter((r) => r.item.match === 'exact'),
    omissions: eligible.filter((r) => r.item.match === 'gap'),
    excluded: rows.length - eligible.length,
  };
}

export type ReviewRow = ReturnType<typeof reviewRows>['manual'][number];
