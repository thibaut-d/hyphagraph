import { describe, expect, it } from 'vitest';
import {
  canSubmit,
  checkRelation,
  decideGraph,
  graphLocked,
  latestSubmission,
  resumeGraph,
  submitGraph,
  type GraphFile,
} from '../graphSubmission';
import {
  anotherSource,
  beginLink,
  recordComparison,
  recordLink,
  startDraft,
  type ManualDraft,
} from '../manual';

const at = '2026-07-14T11:01:00Z';
function addRelationship(draft: ManualDraft, object: string) {
  return recordLink(
    {
      ...beginLink(draft),
      step: 'relation',
      question: 'Acupuncture?',
      passage: {
        origin: 'author',
        reference: 'Test source',
        locator: 'Table 2',
        url: '',
        excerpt: 'Short-term comparison with sham',
      },
      link: { ...startDraft().link, subject: 'Acupuncture', predicate: 'studied for', object },
    },
    at,
  );
}

function file(): GraphFile {
  return { id: 1, draft: addRelationship(startDraft(), 'pain'), rounds: [] };
}

const change = { kind: 'changes', relation: 1, reason: 'Specify the comparator.' } as const;
const approval = { kind: 'approved' as const, reason: 'Checked source.' };

describe('Graph handoff', () => {
  it('sends recorded relationships only and locks the submission independently of the draft', () => {
    const original = file();
    expect(canSubmit({ ...original, draft: startDraft() })).toBe(false);
    const sent = submitGraph(original, at);
    expect(graphLocked(sent)).toBe(true);
    expect(() => resumeGraph(sent)).toThrow();
    expect(() => submitGraph(sent, at)).toThrow();
    original.draft.revisions[0].link.condition = 'Unsent';
    const snapshot = latestSubmission(sent)!;
    expect(snapshot.links[0].link.condition).toBe('');
    expect(snapshot.links[0].passage).not.toBe(original.draft.revisions[0].passage);
    expect(snapshot).not.toHaveProperty('draft');
    expect(original.rounds).toEqual([]);
  });

  it('requires an explanation and a real target, then reopens only that relationship', () => {
    const original = file();
    const sent = submitGraph({ ...original, draft: addRelationship(original.draft, 'sleep') }, at);
    expect(() => decideGraph(sent, 1, { ...change, relation: 3 }, at)).toThrow();
    expect(() => decideGraph(sent, 1, { ...change, reason: ' ' }, at)).toThrow();
    const returned = decideGraph(sent, 1, change, at);
    expect(() => submitGraph(returned, at)).toThrow();
    const editing = resumeGraph(returned);
    expect(editing.editing).toBe(1);
    expect(editing.link.object).toBe('pain');
    const pending = { ...editing, link: { ...editing.link, condition: 'Unfinished' } };
    expect(resumeGraph({ ...returned, draft: pending })).toBe(pending);
    const unrelated = recordLink(
      {
        ...editing,
        editing: 2,
        link: { ...sent.draft.revisions[1].link, condition: 'Other change' },
      },
      at,
    );
    expect(canSubmit({ ...returned, draft: unrelated })).toBe(false);
  });

  it('keeps the first decision and resets checks before approving the corrected submission', () => {
    const sent = checkRelation(submitGraph(file(), at), 1, 1);
    const returned = decideGraph(sent, 1, change, at);
    const editing = resumeGraph(returned);
    const changed = recordLink(
      { ...editing, link: { ...editing.link, condition: 'Compared with sham' } },
      at,
    );
    const second = submitGraph({ ...returned, draft: changed }, at);
    expect(second.rounds.map((r) => r.links[0].version)).toEqual([1, 2]);
    expect(second.rounds[0].decision).toMatchObject(change);
    expect(second.rounds[0].links[0].link.condition).toBe('');
    expect(() => checkRelation(second, 1, 1)).toThrow();
    expect(() => decideGraph(second, 1, change, at)).toThrow();
    expect(() => decideGraph(second, 2, approval, at)).toThrow();
    const reviewed = checkRelation(second, 2, 1);
    const approved = decideGraph(reviewed, 2, approval, at);
    expect(latestSubmission(approved)?.decision).toMatchObject({
      ...approval,
      checked: [1],
      actor: 'local-reviewer',
      at,
    });
    expect(graphLocked(approved)).toBe(true);
    expect(() => decideGraph(approved, 2, change, at)).toThrow();
    expect(() => checkRelation(approved, 2, 1)).toThrow();
    expect(() => submitGraph(approved, at)).toThrow();
  });

  it('requires a separate check for each relationship and supports unchecking', () => {
    const original = file();
    const sent = submitGraph({ ...original, draft: addRelationship(original.draft, 'sleep') }, at);
    expect(() => checkRelation(sent, 1, 3)).toThrow();
    const one = checkRelation(sent, 1, 1);
    expect(() => decideGraph(one, 1, approval, at)).toThrow();
    const both = checkRelation(one, 1, 2);
    expect(() => decideGraph(checkRelation(both, 1, 1), 1, approval, at)).toThrow();
    expect(latestSubmission(decideGraph(both, 1, approval, at))?.decision?.checked).toEqual([1, 2]);
  });

  it('holds a graph until its comparison matches the latest recorded revisions', () => {
    const original = file();
    const other = anotherSource(original.draft, 1);
    const pair = recordLink(
      {
        ...other,
        step: 'relation',
        passage: original.draft.passage,
        link: { ...other.link, predicate: 'assessed for' },
      },
      at,
    );
    const compared = recordComparison(
      {
        ...pair,
        step: 'compare',
        assessment: { ids: [1, 2], kind: 'agreement', reason: 'Same endpoint' },
      },
      at,
    );
    const sent = submitGraph({ ...original, draft: compared }, at);
    expect(sent.rounds[0].comparisons[0].reason).toBe('Same endpoint');
    const returned = decideGraph(sent, 1, change, at);
    const editing = resumeGraph(returned);
    const changed = recordLink(
      { ...editing, link: { ...editing.link, condition: 'Different endpoint timing' } },
      at,
    );
    expect(() => submitGraph({ ...returned, draft: changed }, at)).toThrow();
  });
});
