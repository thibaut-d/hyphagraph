import { describe, it, expect } from 'vitest';
import { bibliographyPair, sharedCitations } from '../bibliography';

const pub = (id: string) => 'https://pubmed.ncbi.nlm.nih.gov/' + id + '/';
describe('shared references in whole bibliographies', () => {
  it('distinguishes the actual numbered references from an inconsistent study table', () => {
    const pair = bibliographyPair(pub('41919066'), pub('36011540'))!;
    expect(pair.shared).toHaveLength(19);
    const article = pair.shared.find((m) => m.pmid === '29220534')!;
    expect(article).toMatchObject({
      doi: '10.1093/pm/pnx263',
      a: { ref: 63 },
      b: { ref: 47, different_marker: 46 },
    });
    expect(
      bibliographyPair(pub('36011540'), pub('41919066'))!
        .shared.map((x) => x.key)
        .sort(),
    ).toEqual(pair.shared.map((x) => x.key).sort());
  });
  it('keeps unindexed sources and a repeated source indeterminate', () => {
    expect(bibliographyPair(pub('41919066'), pub('1'))).toBeUndefined();
    expect(bibliographyPair(pub('41919066'), pub('41919066'))).toBeUndefined();
  });
  it('does not count conflicting, ambiguous or name-only matches', () => {
    const a = { ref: 1, anchor: 'ref1', pmid: '123', doi: '10.1234/abc', surname: 'Jones' };
    const b = { ...a, ref: 2, anchor: 'ref2', doi: '10.1234/ABC' };
    expect(sharedCitations([a], [b]).shared).toHaveLength(1);
    expect(sharedCitations([a], [{ ...b, pmid: '456' }]).ambiguous).toBe(1);
    expect(sharedCitations([a], [a, b]).shared).toHaveLength(0);
    expect(sharedCitations([a], [{ ...b, pmid: undefined, doi: undefined }]).shared).toHaveLength(
      0,
    );
  });
});
