import {
  evidenceFor,
  type Action,
  type BriefChange,
  type BriefTarget,
  type BriefText,
  type EvidenceScope,
  type Question,
  type Revision,
} from './model';
import { latest } from './reviewCase';

export type BriefAddition = {
  target: BriefTarget;
  wording: BriefText;
  sequence?: number;
};

export function briefTarget(q: Question, id: string, scope: EvidenceScope) {
  const target = q.brief?.targets?.find((t) => t.id === id);
  if (!target || evidenceFor(q, id).policy[scope].status !== 'include') return undefined;
  if (target.context && evidenceFor(q, target.context.id).policy[scope].status !== 'include')
    return undefined;
  return target;
}

// Preview and commit use the same transition. A replacement must explicitly opt in
// again, otherwise a stale note could outlive the assertion that supported it.
export function planBriefChange(
  previous: BriefChange | undefined,
  action: Action,
  proposal?: BriefText,
): BriefChange {
  const before = previous?.after;
  switch (action) {
    case 'defer':
      return { before, after: before };
    case 'undo':
      return { before, after: previous?.before };
    case 'reject':
    case 'keep':
      return { before };
    default:
      return { before, after: proposal };
  }
}

// Only the selected row can override a recorded revision in the temporary preview.
// Reading an old proposal in another UI language preserves the reviewer's exact words.
export function briefAdditions(
  q: Question,
  events: Revision[],
  scope: EvidenceScope,
  pending?: { id: string; change: BriefChange },
) {
  const additions: BriefAddition[] = [];
  for (const entry of q.brief?.targets ?? []) {
    const target = briefTarget(q, entry.id, scope);
    if (!target) continue;
    const event = latest(
      events.filter((e) => e.evidenceScope === scope),
      target.id,
    );
    const editing = pending?.id === target.id;
    const wording = editing ? pending.change.after : event?.briefChange?.after;
    if (wording)
      additions.push({ target, wording, sequence: editing ? undefined : event?.sequence });
  }
  return additions;
}

export function impactLabel(change?: BriefChange) {
  const { before, after } = change ?? {};
  if (before?.text === after?.text && before?.lang === after?.lang) return 'impactSame';
  if (!after) return 'impactRemoved';
  return before ? 'impactReplaced' : 'impactAdded';
}
