import { describe, expect, it } from 'vitest';
import { compareReviews, matchReports, reviewFor } from '../reportMatches';

const url = (id: string) => 'https://pubmed.ncbi.nlm.nih.gov/' + id + '/';
const jin = reviewFor(url('41919066'))!;
const wang = reviewFor(url('42620831'))!;
const ye = reviewFor(url('41625751'))!;

describe('review table provenance', () => {
  it('only accepts indexed, distinct PubMed documents', () => {
    expect(reviewFor('https://example.com/41919066/')).toBeUndefined();
    expect(reviewFor(url('41919066') + 'other')).toBeUndefined();
    expect(compareReviews(jin, reviewFor(url('38268732')))).toBeUndefined();
    expect(compareReviews(jin, jin)).toBeUndefined();
  });

  it('retains row numbers, counting repeat citations once and skipping continuation arms', () => {
    expect([jin, wang, ye].map((r) => r.reports.length)).toEqual([17, 26, 16]);
    expect(ye.reports.find((r) => r.ref === 18)?.rows).toEqual([7, 9]);
    expect(ye.reports.find((r) => r.ref === 26)).toBeUndefined();
    expect(compareReviews(ye, jin)?.shared).toHaveLength(5);
    for (const { reports } of [jin, wang, ye]) {
      for (const key of ['doi', 'pmid'] as const) {
        const ids = reports.map((r) => r[key]?.toLowerCase()).filter(Boolean);
        expect(new Set(ids).size).toBe(ids.length);
      }
    }
  });

  it('matches each report once even when both identifiers match', () => {
    expect(
      compareReviews(jin, wang)?.shared.map(({ left, right }) => [left.pmid, left.ref, right.ref]),
    ).toEqual([
      ['1477566', 68, 48],
      ['18758677', 58, 39],
      ['23285415', 60, 38],
    ]);
    expect(compareReviews(wang, jin)?.shared).toHaveLength(3);
  });

  it('keeps incomplete bibliographic matches out of the shared count', () => {
    const result = compareReviews(ye, wang)!;
    expect(result.shared.map((r) => r.left.ref)).toEqual([27]);
    expect(result.pending.map(({ left, right }) => [left.ref, right.ref])).toEqual([
      [20, 25],
      [21, 34],
      [25, 35],
    ]);
    const a = result.pending[0].left;
    expect(matchReports(a, { ...a, volume: undefined })).toBeUndefined();
    expect(matchReports(a, { ...a, fpage: '77' })).toBeUndefined();
  });

  it('normalizes DOI case and isolates contradictory identifiers', () => {
    const a = jin.reports[0];
    const b = { ...a, pmid: undefined, doi: a.doi!.toUpperCase() };
    expect(matchReports(a, b)).toBe('shared');
    expect(matchReports(a, { ...b, pmid: '100' })).toBe('conflict');
    expect(matchReports(a, { ...a, doi: '10.1234/other' })).toBe('conflict');
  });
});
