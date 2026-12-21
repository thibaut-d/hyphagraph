import { describe, expect, it } from 'vitest';
import { mockWorkbench } from '../fixtures';
import { acupunctureExample, acupunctureProjection } from '../acupunctureCase';
import { manualConsensus } from '../manualConsensus';
import {
  beginLink,
  recordLink,
  draftFile,
  compareReadings,
  recordComparison,
  currentLinks,
  type ManualDraft,
} from '../manual';

const at = '2026-12-18T18:00:00Z';
describe('Consensus in a local manual draft', () => {
  it.each(['fr', 'en'] as const)(
    'projects the two questions separately in %s without pooling studies',
    async (lang) => {
      const corpus = await mockWorkbench.load();
      const draft = acupunctureExample(corpus, lang);
      const before = JSON.stringify(draft);
      const group = manualConsensus(draft)!;
      expect(group.branches.map((b) => [b.kind, b.readings.map((r) => r.id)])).toEqual([
        ['effect', [1, 2]],
        ['relevance', [3]],
      ]);
      const study = acupunctureProjection(group, corpus)!;
      expect(study.barrier).toBeUndefined();
      expect(study.shared).toHaveLength(4);
      expect(study.overview.estimate).toMatchObject({
        value: -1.13,
        studies: { text: 8, table: 9 },
      });
      expect(study.brief.guidance?.source.page).toBe(30);
      expect(JSON.stringify(draft)).toBe(before);
      expect(draftFile({ ...draft, includeGuidance: true })).toEqual(draftFile(draft));
      expect(draftFile(draft).validation).toBe('unreviewed');
      expect(draftFile(draft).statements).toHaveLength(3);
      expect(draftFile(draft).statements.every((s) => s.actor === 'example-author')).toBe(true);
    },
  );
  it('requires a current assessment, preserves the reason and never resolves contradictions', async () => {
    const corpus = await mockWorkbench.load();
    const draft = acupunctureExample(corpus, 'fr');
    const barrier = (d: ManualDraft) => acupunctureProjection(manualConsensus(d)!, corpus)!.barrier;
    expect(barrier({ ...draft, comparisons: [] })).toBe('cgPending');
    const edit = beginLink(draft, currentLinks(draft)[0]);
    const changed = recordLink(
      { ...edit, link: { ...edit.link, condition: 'Review the stated follow-up' } },
      at,
    );
    expect(barrier(changed)).toBe('cgStale');
    expect(changed.revisions[3].actor).toBe('local-author');
    expect(acupunctureProjection(manualConsensus(changed)!, corpus)?.revisit).toEqual([1, 2]);
    const review = compareReadings(changed, 2, 1);
    const decided = recordComparison(
      { ...review, assessment: { ids: [1, 2], kind: 'contradiction', reason: 'Disputed' } },
      at,
    );
    expect(barrier(decided)).toBe('cgContradiction');
    expect(manualConsensus(decided)!.assessments[0].reason).toBe('Disputed');
    expect(draft.comparisons).toHaveLength(1);
  });
  it('withholds the prepared claim for an unrelated passage, comparison or partial set', async () => {
    const corpus = await mockWorkbench.load();
    const d = acupunctureExample(corpus, 'en');
    const project = (draft: ManualDraft) => acupunctureProjection(manualConsensus(draft)!, corpus);
    const last = beginLink(d, currentLinks(d)[2]);
    const table = corpus.manualPassages!.find((s) => s.passageId === 'PMID-39165909-pain-table')!;
    expect(
      project(recordLink({ ...last, passage: { origin: 'library', source: table } }, at)),
    ).toBeUndefined();
    expect(project({ ...d, revisions: d.revisions.slice(0, 2), selected: 2 })).toBeUndefined();
    const other = recordLink(
      {
        ...last,
        link: { ...last.link, context: { ...last.link.context, comparator: 'Usual care' } },
      },
      at,
    );
    expect(manualConsensus(other)!.scope).toBeUndefined();
    expect(project(other)).toBeUndefined();
    expect(
      project(recordLink({ ...last, link: { ...last.link, exception: 'Restriction' } }, at)),
    ).toBeUndefined();
    expect(
      project(
        recordLink({ ...last, link: { ...last.link, predicate: 'Large clinical benefit' } }, at),
      ),
    ).toBeUndefined();
    expect(
      acupunctureProjection(manualConsensus(d)!, { ...corpus, manualPassages: [] }),
    ).toBeUndefined();
  });
});
