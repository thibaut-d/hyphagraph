import { describe, expect, it } from 'vitest';
import { mockWorkbench } from '../fixtures';
import { checklistProgress, reviewFile, reviewProgress } from '../editorialFiles';
import type { Revision } from '../model';

describe('Editorial files', () => {
  it('resumes the first unchecked point without starting a comparison or recording a decision', async () => {
    const corpus = await mockWorkbench.load();
    const question = corpus.questions.find((q) => q.key === 'acupuncture')!;
    const file = reviewFile(corpus, question, 'allEvidence');
    const saved = { ...file, checked: ['checkIndication'] };
    expect(checklistProgress(saved)).toMatchObject({ count: 1, total: 3, next: 'checkUnits' });
    expect(checklistProgress({ ...saved, checked: ['checkUnits', 'checkOverlap'] })?.next).toBe(
      'checkIndication',
    );
    expect(checklistProgress({ ...saved, checked: question.brief!.checks })?.next).toBeUndefined();
    expect(reviewProgress(saved)).toBeUndefined();
    expect(saved).toMatchObject({
      started: false,
      revealed: false,
      events: [],
      scope: 'allEvidence',
    });
    expect(checklistProgress(reviewFile(corpus, question, 'approvedOnly'))?.count).toBe(0);
    expect(checklistProgress({ ...saved, started: true, cursor: 'AC9' })?.next).toBe('checkUnits');
  });

  it('keeps sealed and filtered files separate and never counts a deferral as a resolution', async () => {
    const corpus = await mockWorkbench.load();
    const question = corpus.questions.find((q) => q.key === 'acupuncture')!;
    const file = reviewFile(corpus, question, 'allEvidence');
    expect(reviewProgress(file)).toBeUndefined();
    expect(reviewFile(corpus, question, 'approvedOnly').key).not.toBe(file.key);
    const open = { ...file, started: true, revealed: true, cursor: 'AC9' };
    const decision: Revision = {
      sequence: 1,
      id: 'AC9',
      action: 'reject',
      verified: true,
      actor: 'demo',
      at: '2026-12-19',
      reason: 'Checked interval',
      evidenceScope: file.scope,
    };
    expect(reviewProgress(open)).toMatchObject({
      total: 9,
      pending: 9,
      next: { item: { id: 'AC9' } },
    });
    const resolved = reviewProgress({ ...open, events: [decision] })!;
    expect(resolved.pending).toBe(8);
    expect(resolved.next?.item.id).not.toBe('AC9');
    for (const action of ['undo', 'defer'] as const) {
      expect(
        reviewProgress({ ...open, events: [decision, { ...decision, sequence: 2, action }] }),
      ).toMatchObject({
        pending: 9,
        next: { item: { id: 'AC9' } },
      });
    }
    expect(reviewProgress({ ...open, cursor: 'AC5' })?.next?.item.id).toBe('AC5');
    expect(reviewProgress({ ...open, scope: 'approvedOnly' })).toMatchObject({
      total: 0,
      pending: 0,
    });
  });
});
