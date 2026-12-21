import { describe, expect, it } from 'vitest';
import en from '../../i18n/workbench/en.json';
import fr from '../../i18n/workbench/fr.json';
import { fibromyalgiaComparison as pack } from '../fibromyalgiaConditions';
import { fibromyalgiaIndex as index, jansch, sene } from '../fibromyalgiaIndex';
import { fibromyalgiaAccess } from '../fibromyalgiaAccess';
import {
  comparisonEntries,
  comparisonScope,
  initialTopics,
  studyContrast,
} from '../topicComparison';

describe('Topic comparison', () => {
  it('starts on all topics for the symptom example, but respects an explicit pair', () => {
    expect(initialTopics(pack, index.example)).toEqual(['dxFm', 'dgFibres', 'sfnSjo']);
    expect(initialTopics(pack, ['sfnSjo', 'dxFatigue', 'dgFibres'])).toEqual([
      'dgFibres',
      'sfnSjo',
    ]);
    expect(comparisonEntries(pack, index).map((v) => v.destination)).toEqual([
      'fmTitle',
      'dgFibres',
      'sfnSjo',
    ]);
    for (const entry of comparisonEntries(pack, index))
      expect(fibromyalgiaAccess.some((item) => item.title === entry.destination)).toBe(true);
    expect(() => comparisonEntries(pack, { ...index, terms: [] })).toThrow('Unresolved');
  });
  it('keeps only selected pairs, hides the triple and does not reuse an unrelated contrast', () => {
    for (const pair of pack.pairs) {
      const scope = comparisonScope(pack, [...pair.topics].reverse());
      expect(scope.complete).toBe(false);
      expect(scope.pairs).toEqual([pair]);
      expect(!!scope.contrast).toBe(!pair.topics.includes('sfnSjo'));
    }
    const all = comparisonScope(pack, initialTopics(pack, []));
    expect(all.complete).toBe(true);
    expect(all.pairs).toHaveLength(3);
    expect(() => comparisonScope(pack, ['dxFm', 'dxFm'])).toThrow();
    expect(() => comparisonScope(pack, ['dxFm', 'other'])).toThrow();
  });
  it('compares arms in the same paper, using the original precision and denominator', () => {
    expect(pack.contrast.study).toBe(jansch);
    expect(studyContrast(pack.contrast)).toEqual([
      {
        label: 'cxAnyBurn',
        counts: [
          { count: 66, total: 158 },
          { count: 45, total: 53 },
        ],
      },
      {
        label: 'dxFatigue',
        counts: [
          { count: 139, total: 158 },
          { count: 3, total: 53 },
        ],
      },
    ]);
    expect(() =>
      studyContrast({ ...pack.contrast, study: sene, topics: ['sfnSjo', 'dgFibres'] }),
    ).toThrow('distinct arm');
    expect(() => studyContrast({ ...pack.contrast, outcomes: ['cxDry'] })).toThrow('invalid count');
  });
  it('locates both languages and provenance for each reading and related study', () => {
    const notes = [
      ...pack.entries.flatMap((row) => [row.signs, row.investigations]),
      ...pack.pairs.flatMap((row) => [
        ...(row.context ? [row.context] : []),
        row.summary,
        ...row.studies,
      ]),
    ];
    for (const note of notes) {
      expect(new URL(note.source.url).protocol).toBe('https:');
      for (const copy of [en, fr]) {
        expect(copy[note.text as keyof typeof copy]).toBeTruthy();
        expect(copy[('tcKind_' + note.source.kind) as keyof typeof copy]).toBeTruthy();
        if (typeof note.source.credit === 'string')
          expect(copy[note.source.credit as keyof typeof copy]).toBeTruthy();
      }
    }
    expect(
      pack.entries.map((entry) => [entry.signs.source.kind, entry.investigations.source.kind]),
    ).toEqual([
      ['guide', 'guide'],
      ['study', 'study'],
      ['information', 'criteria'],
    ]);
    expect(pack.pairs[1].summary.source.url).toBe(index.studies[2].url);
    expect(pack.pairs[2].studies[1].source.url).toBe(sene.url);
    for (const copy of [en, fr]) {
      for (const pair of pack.pairs) {
        const labels = pair.studies.flatMap((entry) => [
          entry.heading,
          ...(entry.detail ? [entry.detail] : []),
        ]);
        const extra = pair.highlight;
        if (extra)
          labels.push(extra.heading, extra.distinction, extra.disclosure, ...extra.queries);
        for (const label of labels) expect(copy[label as keyof typeof copy], label).toBeTruthy();
      }
    }
  });
});
