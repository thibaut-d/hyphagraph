import { describe, expect, it } from 'vitest';
import en from '../../i18n/workbench/en.json';
import fr from '../../i18n/workbench/fr.json';
import { fibromyalgiaComparison as pack } from '../fibromyalgiaConditions';
import { relationReading } from '../topicRelations';

const map = pack.relations!;

describe('Concept relations', () => {
  it('resolves every reading, related link and citation in both languages', () => {
    const items = [map.subject, ...map.branches, ...map.facets, map.unresolved];
    expect(items).toHaveLength(7);
    const keys = [map.title, map.action, map.overview];
    for (const item of items) {
      expect(relationReading(map, item.title)).toBe(item);
      keys.push(item.title, item.role, item.question, item.answer);
      for (const key of item.related) expect(relationReading(map, key)).not.toBe(item);
      expect(item.evidence.length).toBeGreaterThan(0);
      for (const { heading, text, detail, source } of item.evidence) {
        keys.push(heading, text, 'tcKind_' + source.kind);
        if (detail) keys.push(detail);
        if (typeof source.credit === 'string') keys.push(source.credit);
        expect(new URL(source.url).protocol).toBe('https:');
      }
    }
    for (const copy of [en, fr]) {
      for (const key of keys) expect(copy[key as keyof typeof copy], key).toBeTruthy();
    }
  });

  it('rejects missing and ambiguous map addresses', () => {
    expect(() => relationReading(map, 'unknown')).toThrow('Unresolved');
    expect(() =>
      relationReading({ ...map, branches: [...map.branches, map.subject] }, map.subject.title),
    ).toThrow('ambiguous');
  });

  it('keeps biopsy estimates separate from the clinical definition used for overlap', () => {
    const [report, limit, measurement, diagnosis] = relationReading(map, 'pmxBiopsy').evidence;
    expect(report.source.url).toContain('41670166');
    expect(pack.pairs[0].context).toBe(report);
    expect([report, limit, measurement, diagnosis].map((entry) => entry.source.kind)).toEqual([
      'report',
      'review',
      'meta',
      'study',
    ]);
    expect(measurement.source.url).toContain('PMC9139885');
    expect(measurement.detail).toBe('pmxDensityLimit');
    expect(pack.pairs[0].studies[0]).toBe(measurement);
    expect(pack.pairs[0].studies[1]).toBe(diagnosis);
    expect(pack.pairs[0].summary).toBe(limit);
    expect(limit.source.url).toContain('39726855');
  });

  it('links the open question to both readings and distinct study designs', () => {
    expect(map.unresolved.related).toEqual(map.facets.map((item) => item.title));
    for (const item of map.facets) expect(item.related).toContain(map.unresolved.title);
    expect(map.unresolved.evidence.map(({ source }) => new URL(source.url).pathname)).toEqual([
      '/39726855/',
      '/32478943/',
      '/24243538/',
    ]);
  });
});
