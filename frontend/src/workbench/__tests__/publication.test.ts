import { describe, expect, it } from 'vitest';
import { followedCards, markRead, setFollowing } from '../cardFollowing';
import { mockWorkbench } from '../fixtures';
import { arayaConclusion, issueNotice, noticeExample, noticeStudy } from '../acupunctureNotice';
import { canReceiveJin, receiveJin, submitEvidenceUpdate } from '../acupunctureUpdate';
import {
  currentEdition,
  currentNotice,
  decideCard,
  editCard,
  readyToSubmit,
  releasedCard,
  startCard,
  submitCard,
  submittedCard,
  type CardText,
} from '../editorialCard';
import {
  checkRelation,
  decideGraph,
  latestSubmission,
  submitGraph,
  type GraphFile,
} from '../graphSubmission';
import { startDraft, recordLink } from '../manual';
import { isPublished, publishCard, publicationBlock, readingFile } from '../publication';
import { manualResearchPassages } from '../research';

const copy = { lang: 'en' as const, t: (key: string) => key };
const at = '2026-03-10T09:00:00Z';
const wording = {
  answer: 'First answer',
  population: 'Adults',
  benefit: 'No clear difference over sham',
  limits: 'Short term only',
};
function approveGraph(file: GraphFile) {
  const snapshot = latestSubmission(file)!;
  const checked = snapshot.links.reduce((f, r) => checkRelation(f, snapshot.number, r.id), file);
  return decideGraph(checked, snapshot.number, { kind: 'approved', reason: 'Source checked' }, at);
}
function initial() {
  const draft = recordLink(
    {
      ...startDraft(),
      step: 'relation',
      question: 'Acupuncture?',
      passage: {
        origin: 'library',
        source: manualResearchPassages.find((p) => p.passageId === 'PMID-23728665-analysis-2.1')!,
      },
      link: {
        ...startDraft().link,
        subject: 'Acupuncture',
        predicate: 'studied for',
        object: 'pain',
      },
    },
    at,
  );
  return approveGraph(
    submitGraph(
      {
        draft,
        id: 1,
        rounds: [],
        target: { key: 'acupuncture', language: 'en', question: draft.question },
      },
      at,
    ),
  );
}
function sign(file: GraphFile, text: CardText = wording) {
  const sent = submitCard(editCard(startCard(file, 'en'), text), at);
  return decideCard(
    sent,
    submittedCard(sent)!.number,
    {
      kind: 'approve',
      checked: latestSubmission(sent)!.links.map((l) => l.id),
      clear: true,
      reason: 'Text checked',
    },
    at,
  );
}
function publish(file: GraphFile) {
  return publishCard([file], file, 'en', 'Documented change', at);
}
describe('Practitioner publication', () => {
  it('requires a separate decision on a bound, approved and up-to-date dossier', () => {
    const base = initial();
    const signed = sign(base);
    expect(() => publish(base)).toThrow();
    expect(() => publish(submitCard(editCard(startCard(base, 'en'), wording), at))).toThrow();
    expect(() => publish({ ...signed, target: undefined })).toThrow();
    expect(() => publish({ ...signed, edition: { ...signed.edition!, graphNumber: 5 } })).toThrow();
    expect(() => publishCard([signed], signed, 'en', ' ', at)).toThrow();
    expect(() => publishCard([base], signed, 'en', 'Stale', at)).toThrow();
    expect(() => publishCard([signed], signed, 'fr', 'Wrong language', at)).toThrow();
    expect(currentEdition(signed)).toBeUndefined();
  });
  it('keeps the active reading specific to its question, language and dossier', () => {
    const signed = sign(initial());
    const active = publish(signed);
    const other = { ...signed, id: 2 };
    expect(readingFile([active], 'acupuncture', 'en')).toBe(active);
    expect(readingFile([active], 'acupuncture', 'fr')).toBeUndefined();
    expect(readingFile([active], 'referral', 'en')).toBeUndefined();
    expect(publicationBlock([other, active], other, 'en')).toBe('pubConflict');
    expect(() => publish(active)).toThrow();
    expect(currentEdition(active)?.graph).not.toBe(latestSubmission(signed));
    expect(releasedCard(currentEdition(active)!).text).not.toBe(submittedCard(signed)?.text);
  });
  it('ties the alert to the exact passage and leaves the published graph untouched', () => {
    const active = publish(sign(initial()));
    expect(canReceiveJin(active)).toBe(true);
    const other = structuredClone(active);
    other.publications![0].graph.links[0].passage = {
      origin: 'library',
      source: manualResearchPassages[1],
    };
    expect(canReceiveJin(other)).toBe(false);
    const flagged = receiveJin(active, at);
    expect(() => receiveJin(flagged, at)).toThrow();
    const pending = submitEvidenceUpdate(flagged, copy, at);
    expect(isPublished(pending)).toBe(false);
    expect(currentEdition(pending)).toBe(currentEdition(active));
    expect(latestSubmission(pending)?.links).toHaveLength(2);
    expect(latestSubmission(pending)?.links[1].passage).toMatchObject({
      source: {
        passageId: 'PMID-41919066-abstract-pain',
        methodsExcerpt: expect.stringContaining('with or without sham'),
        publication: { authors: 'Jin et al.' },
      },
    });
    expect(latestSubmission(pending)?.comparisons[0]).toMatchObject({
      kind: 'divergence',
      stale: false,
    });
    expect(pending.checked).toEqual([]);
    expect(pending.edition).toBeUndefined();
    expect(() => startCard(pending, 'en')).toThrow();
    expect(() => submitEvidenceUpdate(pending, copy, at)).toThrow();
  });
  it('requires new wording, a fresh review of both passages and explicit replacement', () => {
    const active = publish(sign(initial()));
    const pending = submitEvidenceUpdate(receiveJin(active, at), copy, at);
    const revised = approveGraph(pending);
    const draft = startCard(revised, 'en');
    expect(draft.edition?.draft).toEqual(wording);
    expect(readyToSubmit(draft)).toBe(false);
    const updated = { ...wording, answer: 'Mixed controls' };
    const sent = submitCard(editCard(draft, updated), at);
    expect(() =>
      decideCard(sent, 1, { kind: 'approve', checked: [1], clear: true, reason: 'Partial' }, at),
    ).toThrow();
    const signed = sign(revised, updated);
    expect(currentEdition(signed)).toBe(currentEdition(active));
    const replacement = publish(signed);
    const [first, second] = replacement.publications!;
    expect(first.graph.links).toHaveLength(1);
    expect(second.graph.links).toHaveLength(2);
    expect(releasedCard(first).text).toEqual(wording);
    expect(releasedCard(second).text).toEqual(updated);
    expect(currentEdition(replacement)?.number).toBe(2);
    expect(isPublished(replacement)).toBe(true);
    expect(canReceiveJin(replacement)).toBe(false);
    expect(() => publish(replacement)).toThrow();
  });
});

describe('Practitioner notices', () => {
  const reason = 'The clinical importance is disputed';
  const seed = () => noticeExample([], 3, 'Acupuncture?', copy, at);
  const warn = (file: GraphFile) =>
    issueNotice([file], file, 'en', { kind: 'warning', reason, checked: true }, at);
  const hold = (file: GraphFile) =>
    issueNotice([file], file, 'en', { kind: 'suspended', reason, checked: true }, at);
  it('only shows the latest public change and keeps acknowledgements separate from editorial state', async () => {
    const { questions } = await mockWorkbench.load();
    const q = questions.find((item) => item.key === 'acupuncture')!;
    const before = seed();
    const follows = setFollowing([], q, 'en', before, true);
    expect(followedCards(follows, questions, [before], 'en')[0].unread).toBe(false);
    const flagged = warn(before);
    const warning = followedCards(follows, questions, [flagged], 'en')[0];
    expect(warning.update?.kind).toBe('warning');
    const held = hold(flagged);
    const delayed = markRead(follows, warning);
    const cards = followedCards(delayed, questions, [held], 'en');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ unread: true, update: { kind: 'suspended' } });
    const read = markRead(delayed, cards[0]);
    expect(currentNotice(held)?.kind).toBe('suspended');
    const ready = sign(approveGraph(submitEvidenceUpdate(held, copy, at)));
    expect(followedCards(read, questions, [ready], 'en')[0]).toMatchObject({
      unread: false,
      update: { kind: 'suspended' },
    });
    const live = publish(ready);
    expect(followedCards(read, questions, [live], 'en')[0]).toMatchObject({
      unread: true,
      update: { kind: 'published', resolution: 'noticeRestored', number: 2 },
    });
    expect(followedCards(follows, questions, [live], 'en')).toHaveLength(1);
  });
  it('separates follows by question and language and starts afresh on resubscription', async () => {
    const { questions } = await mockWorkbench.load();
    const q = questions.find((item) => item.key === 'acupuncture')!;
    const other = questions.find((item) => item.key !== q.key)!;
    const initial = setFollowing([], other, 'en', undefined, true);
    const follows = setFollowing(initial, q, 'en', undefined, true);
    const held = hold(seed());
    const list = followedCards(follows, questions, [held], 'en');
    expect(list.map((c) => c.question.key)).toEqual([q.key, other.key]);
    expect(list[1].unread).toBe(false);
    expect(followedCards(follows, questions, [held], 'fr')).toEqual([]);
    expect(setFollowing(follows, q, 'en', held, true)).toBe(follows);
    expect(() => setFollowing([], other, 'en', held, true)).toThrow();
    const removed = setFollowing(follows, q, 'en', held, false);
    expect(removed).toEqual(initial);
    const again = setFollowing(removed, q, 'en', held, true);
    expect(followedCards(again, questions, [held], 'en')[0]).toMatchObject({
      unread: false,
      update: { kind: 'suspended' },
    });
  });
  it('does not send incoming papers or drafts to readers', async () => {
    const { questions } = await mockWorkbench.load();
    const q = questions.find((item) => item.key === 'acupuncture')!;
    const active = publish(sign(initial()));
    const follows = setFollowing([], q, 'en', active, true);
    const pending = receiveJin(active, at);
    const before = followedCards(follows, questions, [active], 'en');
    expect(followedCards(follows, questions, [pending], 'en')).toEqual(before);
    expect(
      followedCards(follows, questions, [submitEvidenceUpdate(pending, copy, at)], 'en'),
    ).toEqual(before);
  });
  it('requires an eligible review, matching edition, language, reason and attestation', () => {
    const file = seed();
    const decision = { kind: 'warning' as const, reason, checked: true };
    expect(currentNotice(file)).toBeUndefined();
    expect(noticeStudy(file)?.passageId).toBe(arayaConclusion);
    expect(() => warn(publish(sign(initial())))).toThrow();
    expect(() => issueNotice([file], file, 'fr', decision, at)).toThrow();
    expect(() => issueNotice([], file, 'en', decision, at)).toThrow();
    expect(() => issueNotice([file], file, 'en', { ...decision, reason: ' ' }, at)).toThrow();
    expect(() => issueNotice([file], file, 'en', { ...decision, checked: false }, at)).toThrow();
    expect(() => noticeExample([file], 4, 'Acupuncture?', copy, at)).toThrow();
  });
  it('escalates without changing the published text or exposing an earlier edition', () => {
    const file = seed();
    const flagged = warn(file);
    const held = hold(flagged);
    expect(currentEdition(held)).toBe(currentEdition(file));
    expect(held.notices?.map((n) => n.kind)).toEqual(['warning', 'suspended']);
    expect(held.alert).toBe(flagged.alert);
    expect(readingFile([held], 'acupuncture', 'en')).toBe(held);
    expect(() => warn(flagged)).toThrow();
    expect(() => warn(held)).toThrow();
    expect(() => hold(held)).toThrow();
    expect(currentNotice(hold(file))?.kind).toBe('suspended');
  });
  it('allows suspension during review and requires a new signed answer and benefit before replacing', () => {
    const held = hold(submitEvidenceUpdate(warn(seed()), copy, at));
    const checked = approveGraph(held);
    expect(latestSubmission(checked)?.links[1].passage).toMatchObject({
      source: { passageId: arayaConclusion },
    });
    const draft = startCard(checked, 'en');
    expect(readyToSubmit(editCard(draft, { ...draft.edition!.draft, answer: 'Changed' }))).toBe(
      false,
    );
    const signed = sign(checked);
    expect(currentNotice(signed)?.kind).toBe('suspended');
    const corrupt = structuredClone(signed);
    latestSubmission(corrupt)!.links.pop();
    expect(() => publish(corrupt)).toThrow();
    const fresh = publish(signed);
    expect(currentEdition(fresh)?.number).toBe(2);
    expect(currentNotice(fresh)).toBeUndefined();
    expect(fresh.notices).toEqual(held.notices);
    expect(noticeStudy(fresh)).toBeUndefined();
    expect(() => warn(fresh)).toThrow();
  });
  it('can also flag a Jin edition without losing earlier comparisons', () => {
    const base = publish(sign(initial()));
    const reviewed = approveGraph(submitEvidenceUpdate(receiveJin(base, at), copy, at));
    const second = publish(sign(reviewed, { ...wording, answer: 'Potential effect' }));
    const next = submitEvidenceUpdate(hold(second), copy, at);
    expect(latestSubmission(next)?.links).toHaveLength(3);
    expect(latestSubmission(next)?.comparisons.map((c) => c.ids)).toEqual([
      [1, 2],
      [2, 3],
    ]);
  });
});
