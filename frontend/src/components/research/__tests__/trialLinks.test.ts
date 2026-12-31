import { describe, expect, it } from 'vitest';
import type { TrialHit } from '../../../api/researchQuestions';
import { bibliographyPair } from '../bibliography';
import { trialLinks } from '../trialLinks';

const pair = bibliographyPair(
  'https://pubmed.ncbi.nlm.nih.gov/41919066/',
  'https://pubmed.ncbi.nlm.nih.gov/36011540/',
)!;
const hit = (pmid: string, doi: string): TrialHit => ({
  pmid,
  doi,
  kind: 'abstract',
  method: { fr: '', en: '' },
  group: null,
  visits: [],
  rows: [],
  page: null,
  table: null,
});
const karatay = hit('29220534', '10.1093/pm/pnx263');
const deluze = hit('1477566', '10.1136/bmj.305.6864.1249');
const martin = hit('16770975', '10.4065/81.6.749');
describe('trial paths', () => {
  it('traverses either bibliography without treating two citations as independent reports', () => {
    const results = trialLinks(
      pair,
      [karatay, deluze, martin, hit('99', '10.5555/no')],
      'pmid:29220534',
    );
    expect(results.map((r) => r.links.map((l) => l.entry.ref))).toEqual([[63, 47], [68], [69]]);
    expect(results[0].links[1].entry.different_marker).toBe(46);
    expect(results[0].links[0].url).toContain('#cit0063');
    expect(results.map((r) => r.focused)).toEqual([true, false, false]);
  });
  it('never promotes a conflict, duplicate identifier or missing focus', () => {
    expect(trialLinks(pair, [{ ...karatay, doi: '10.9999/no' }], null)).toEqual([]);
    const dup = { ...pair, a: { ...pair.a, entries: [...pair.a.entries, ...pair.a.entries] } };
    const results = trialLinks(dup, [karatay, deluze], 'pmid:29220534');
    expect(results).toHaveLength(1);
    expect(results[0].focused).toBe(false);
    expect(results[0].links.map((l) => l.index)).toEqual([1]);
    expect(trialLinks(pair, [karatay], 'pmid:99')[0].focused).toBe(false);
  });
});
