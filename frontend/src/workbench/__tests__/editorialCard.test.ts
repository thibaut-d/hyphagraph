import { describe, it, expect } from 'vitest';
import { checkRelation, decideGraph, submitGraph, type GraphFile } from '../graphSubmission';
import { recordLink, startDraft } from '../manual';
import {
  approvedGraph,
  canDecideCard,
  decideCard,
  editCard,
  readyToSubmit,
  startCard,
  submitCard,
  submittedCard,
} from '../editorialCard';

const at = '2026-07-14T11:01:00Z';
const wording = {
  answer: 'Study finding only',
  population: 'Study participants',
  benefit: 'No clear difference',
  limits: 'Short term only',
};
const review = {
  kind: 'approve' as const,
  checked: [1, 2],
  clear: true,
  reason: 'Faithful to both passages',
};
function graph(): GraphFile {
  let draft = startDraft();
  for (const object of ['pain', 'sleep']) {
    draft = recordLink(
      {
        ...draft,
        step: 'relation',
        question: 'Acupuncture?',
        passage: {
          origin: 'author',
          reference: 'Test',
          locator: object,
          url: '',
          excerpt: 'Study excerpt',
        },
        link: { ...draft.link, subject: 'Acupuncture', predicate: 'studied for', object },
      },
      at,
    );
  }
  return submitGraph({ id: 3, draft, rounds: [] }, at);
}
function approved(): GraphFile {
  const checked = checkRelation(checkRelation(graph(), 1, 1), 1, 2);
  return decideGraph(checked, 1, { kind: 'approved', reason: 'Verified graph' }, at);
}
function write() {
  return editCard(startCard(approved(), 'fr'), wording);
}
describe('Editorial sign-off', () => {
  it('requires an approved snapshot and keeps the original evidence', () => {
    expect(() => startCard(graph(), 'fr')).toThrow();
    const file = write();
    expect(startCard(file, 'en')).toBe(file);
    expect(file.edition?.language).toBe('fr');
    expect(approvedGraph(file)).toBe(file.rounds[0]);
    expect(() =>
      submitCard({ ...file, edition: { ...file.edition!, graphNumber: 7 } }, at),
    ).toThrow();
  });
  it('keeps a resumable draft private and blocks incomplete content', () => {
    const file = editCard(write(), { ...wording, limits: ' ' });
    expect(submittedCard(file)).toBeUndefined();
    expect(readyToSubmit(file)).toBe(false);
    expect(() => submitCard(file, at)).toThrow();
  });
  it('submits a separate copy and requires all relationship checks, clarity and a reason', () => {
    const file = write();
    const sent = submitCard(file, at);
    expect(submittedCard(sent)?.text).not.toBe(file.edition?.draft);
    expect(() => editCard(sent, wording)).toThrow();
    expect(() => submitCard(sent, at)).toThrow();
    for (const patch of [
      { clear: false },
      { reason: ' ' },
      { checked: [1] },
      { checked: [1, 1] },
      { checked: [1, 2, 9] },
    ]) {
      expect(canDecideCard(sent, { ...review, ...patch })).toBe(false);
    }
  });
  it('requires changed wording after a return and preserves the earlier submission', () => {
    const sent = submitCard(write(), at);
    const returned = decideCard(
      sent,
      1,
      { kind: 'return', checked: [], clear: false, reason: 'Specify comparator' },
      at,
    );
    expect(readyToSubmit(editCard(returned, { ...wording, limits: ' Short term only ' }))).toBe(
      false,
    );
    const revision = editCard(returned, {
      ...wording,
      limits: 'Sham comparison at short follow-up',
    });
    expect(submittedCard(revision)?.text).toEqual(wording);
    const next = submitCard(revision, at);
    expect(() => decideCard(next, 1, review, at)).toThrow();
    expect(next.edition?.submissions[0].decision?.reason).toBe('Specify comparator');
    expect(submittedCard(next)?.decision).toBeUndefined();
    expect(submittedCard(next)?.number).toBe(2);
  });
  it('signs the reviewed text once, without changing the graph or publishing anything', () => {
    const sent = submitCard(write(), at);
    const signed = decideCard(sent, 1, review, at);
    expect(signed.rounds).toBe(sent.rounds);
    expect(submittedCard(signed)?.decision).toMatchObject({
      ...review,
      actor: 'local-reviewer',
      at,
    });
    expect(submittedCard(sent)?.decision).toBeUndefined();
    expect(() => decideCard(signed, 1, review, at)).toThrow();
    expect(() => editCard(signed, wording)).toThrow();
  });
});
