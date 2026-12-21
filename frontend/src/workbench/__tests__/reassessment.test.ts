import { describe, it, expect } from 'vitest';
import en from '../../i18n/workbench/en.json';
import { mockWorkbench } from '../fixtures';
import { canDecide, startVersions, versionState, receivePaper } from '../cardVersions';
import {
  beginReassessment,
  editAssignment,
  sendReassessment,
  checkReassessment,
  reassessmentState,
} from '../reassessment';

const copy = { lang: 'en' as const, t: (key: string) => en[key as keyof typeof en] };
const at = '2026-12-19T13:00:00Z';
const start = async () =>
  beginReassessment(startVersions(await mockWorkbench.load(), copy), copy, at);
describe('Shared reassessment of the Jin paper', () => {
  it('traces two distinct outcomes and counts the downstream summary only once', async () => {
    const book = await start();
    const { direct, downstream, findings, lane } = reassessmentState(book);
    expect(direct.map((c) => c.id)).toEqual(['painCard', 'fatigueCard']);
    expect(downstream.map((c) => c.id)).toEqual(['summary']);
    expect(downstream[0].paths.map((path) => path.via)).toEqual([
      ['painCard', 'summary'],
      ['fatigueCard', 'summary'],
    ]);
    expect(new Set(findings.flatMap((f) => f.citations.map((c) => c.document)))).toEqual(
      new Set(['PMID-41919066']),
    );
    expect(findings[1].citations.map((c) => c.passage)).toEqual([
      'PMID-41919066-abstract-fatigue',
      'PMID-41919066-fig-4A',
      'PMID-41919066-fig-4B',
    ]);
    expect(lane).toBe('contribute');
    expect(() => beginReassessment(book, copy, at)).toThrow();
    expect(() => receivePaper(book, copy, at)).toThrow();
    expect(() => reassessmentState({ ...book, lang: 'fr' })).toThrow();
    expect(() => reassessmentState({ ...book, snapshot: 'other' })).toThrow();
    const changed = structuredClone(book);
    changed.revision!.paper.methods = 'Updated eligibility criteria';
    expect(() => reassessmentState(changed)).toThrow();
  });
  it('resumes edited questions only for the same dossier, language and target edition', async () => {
    const book = await start();
    expect(reassessmentState(book).resumeDraft).toBe(false);
    const draft = editAssignment(book, 'pain', { question: 'Separate sham controls?' });
    expect(reassessmentState(draft).resumeDraft).toBe(true);
    expect(draft.reassessment!.log).toEqual([]);
    expect(() => reassessmentState({ ...draft, lang: 'fr' })).toThrow();
    expect(() => reassessmentState({ ...draft, snapshot: 'other' })).toThrow();
    const stale = structuredClone(draft);
    stale.revision!.edition.number++;
    expect(() => reassessmentState(stale)).toThrow('Mismatched reassessment draft cursor');
    const unrelated = structuredClone(draft);
    unrelated.reassessment!.draftCursor!.key = 'another dossier';
    expect(() => reassessmentState(unrelated)).toThrow('Mismatched reassessment draft cursor');

    const sent = sendReassessment(draft, at);
    expect(reassessmentState(sent).resumeDraft).toBe(false);
    expect(sent.reassessment!.draftCursor).toBeUndefined();
    expect(sent.reassessment!.instructions.pain.question).toBe('Separate sham controls?');
  });
  it('locks the sent questions, checks methods once and leaves practitioner editions untouched', async () => {
    const book = await start();
    expect(() => sendReassessment(editAssignment(book, 'pain', { question: '  ' }), at)).toThrow();
    const draft = editAssignment(book, 'pain', { question: 'Compare controls' });
    const sent = sendReassessment(draft, at);
    expect(reassessmentState(sent)).toMatchObject({ next: 'methods', lane: 'review' });
    expect(() => editAssignment(sent, 'pain', { question: 'Changed' })).toThrow();
    expect(() => sendReassessment(sent, at)).toThrow();
    expect(() => checkReassessment(sent, 'pain', 'Premature', at)).toThrow();
    expect(() => checkReassessment(sent, 'methods', '  ', at)).toThrow();
    const common = checkReassessment(sent, 'methods', 'Controls differ', at);
    const pain = checkReassessment(common, 'pain', 'No isolated effect', at);
    expect(reassessmentState(pain)).toMatchObject({ next: 'fatigue', ready: false });
    expect(() => checkReassessment(pain, 'methods', 'Repeated', at)).toThrow();
    const choice = { kind: 'approve', checked: true, inspected: true, reason: 'Reviewed' } as const;
    expect(canDecide(pain, choice)).toBe(false);
    const complete = checkReassessment(pain, 'fatigue', 'Separate horizons', at);
    expect(canDecide(complete, choice)).toBe(true);
    expect(reassessmentState(complete).notes).toEqual({
      methods: 'Controls differ',
      pain: 'No isolated effect',
      fatigue: 'Separate horizons',
    });
    expect(reassessmentState(complete)).toMatchObject({
      ready: true,
      canSend: false,
      lane: 'review',
    });
    expect(versionState(complete).current).toEqual(book.baseline);
    expect(complete.impactDecisions).toEqual([]);
    expect(complete.reassessment!.log[0]).toMatchObject({
      actor: 'contribute',
      instructions: { pain: { question: 'Compare controls' } },
    });
  });
  it('keeps prior findings when a deferred question returns', async () => {
    const book = await start();
    const deferred = editAssignment(book, 'fatigue', { defer: true });
    expect(() => sendReassessment(deferred, at)).toThrow();
    const delayed = editAssignment(deferred, 'fatigue', { reason: 'Reconcile abstract' });
    expect(() =>
      sendReassessment(editAssignment(delayed, 'pain', { defer: true, reason: 'Later' }), at),
    ).toThrow();
    const sent = sendReassessment(delayed, at);
    const checked = checkReassessment(
      checkReassessment(sent, 'methods', 'Reviewed once', at),
      'pain',
      'Reviewed pain',
      at,
    );
    expect(reassessmentState(checked)).toMatchObject({
      stage: 'deferred',
      resumeDraft: true,
      lane: 'contribute',
      remaining: ['fatigue'],
    });
    expect(() => editAssignment(checked, 'pain', { defer: true })).toThrow();
    const again = sendReassessment(editAssignment(checked, 'fatigue', { defer: false }), at);
    expect(reassessmentState(again)).toMatchObject({
      lane: 'review',
      assigned: ['fatigue'],
      next: 'fatigue',
    });
    const complete = checkReassessment(again, 'fatigue', 'Checked duration', at);
    expect(
      complete.reassessment!.log.filter((e) => e.action === 'check' && e.target === 'methods'),
    ).toHaveLength(1);
    expect(complete.reassessment!.log[0]).toMatchObject({
      instructions: { fatigue: { defer: true, reason: 'Reconcile abstract' } },
    });
  });
});
