import { describe, expect, it } from 'vitest';
import { candidates, citationFor, plotFor } from '../contributions';
import type { Finding } from '../comparison';
import { primaryCheck, checkVisit } from '../primaryReport';

function finding(pmid: string, statistic: string, scope: Finding['relation']['scope']): Finding {
  return {
    source: {
      source_id: pmid,
      source_title: pmid,
      source_kind: 'study',
      relation_id: 'finding',
      relation_kind: 'effect',
      relation_direction: 'supports',
      relation_confidence: 1,
      within_group: false,
      evidence_weight: 1,
      contribution_percentage: 0,
      statement_kind: 'finding',
      source_url: 'https://pubmed.ncbi.nlm.nih.gov/' + pmid + '/',
    },
    relation: {
      id: 'finding',
      created_at: '',
      updated_at: '',
      source_id: pmid,
      status: 'confirmed',
      scope,
      evidence_context: { statistical_support: statistic },
      roles: Object.entries({
        agent: 'acupuncture',
        target: 'pain',
        condition: 'fibromyalgia',
      }).map(([role_type, entity_slug]) => ({
        role_type,
        entity_slug,
        id: role_type,
        entity_id: entity_slug,
        relation_revision_id: 'rev',
      })),
    },
  };
}
const jin = () =>
  finding('41919066', 'SMD = -0.72, 95% CI: -1.02 to -0.41, P < 0.01', {
    comparator: 'conventional treatment, with or without sham acupuncture',
  });
const ye = (timeframe: string, stat: string) =>
  finding('41625751', stat, {
    timeframe,
    comparator: 'Mixed trial controls, including sham acupuncture, medication and no intervention',
    'subgroup.analysis': 'Treatment duration subgroup',
    outcome_measure: 'Pain intensity',
  });
const early = () => ye('2–4 weeks', 'SMD −1.11; 95% CI: −1.34, −0.88; I2 = 31.6%');
describe('primary trial checks', () => {
  const a = plotFor(jin())!,
    b = plotFor(early())!;
  const pairs = candidates(a, b)!;
  it.each([
    ['Karatay 2018', -1.25, -1.07, -0.88],
    ['Martin 2006', -0.4, -0.51, -0.28],
  ] as const)('compares both visit hypotheses for %s', (label, j, y, end) => {
    const { left, right } = pairs.find((p) => p.left.label === label)!;
    const check = primaryCheck(a, left, b, right)!;
    expect(primaryCheck(b, right, a, left)).toEqual(check);
    const month = checkVisit(check, 'month');
    expect(month.jin?.value).toBeCloseTo(j, 2);
    expect(month.ye.value).toBeCloseTo(y, 2);
    expect(month.jin?.agrees && month.ye.agrees).toBe(true);
    const immediate = checkVisit(check, 'end');
    expect(immediate.jin).toBeUndefined();
    expect(immediate.ye.agrees).toBe(false);
    expect(immediate.ye.value).toBeCloseTo(end, 2);
  });
  it('rejects mismatched arms, unlinked rows and stale selections', () => {
    const { left, right } = pairs[0];
    expect(primaryCheck(a, left, b, pairs[1].right)).toBeUndefined();
    expect(primaryCheck(a, left, { ...b, timeframe: '5–6 weeks' }, right)).toBeUndefined();
    expect(primaryCheck(a, left, b, { ...right })).toBeUndefined();
    const wrong = { ...left, arms: [24, 25] as [number, number] };
    expect(primaryCheck({ ...a, rows: [wrong] }, wrong, b, right)).toBeUndefined();
  });
});
describe('published plot contributions', () => {
  it('excludes the long-term Targino result from Jin 3A and retains the discrepancy', () => {
    const plot = plotFor(jin())!;
    expect(plot.rows).toHaveLength(16);
    expect(plot.rows.map((r) => r.ref)).not.toContain(58);
    expect(plot.rows.reduce((n, r) => n + r.arms![0] + r.arms![1], 0)).toBe(703);
    expect(plot.rows.reduce((n, r) => n + r.weight, 0)).toBeCloseTo(100, 1);
    expect(plot.rows.every((r) => citationFor(plot, r)?.year === r.label.split(' ')[1])).toBe(true);
  });
  it('keeps S2 weights on the published denominator and leaves ambiguous labels unresolved', () => {
    const mid = plotFor(ye('5–6 weeks', 'SMD −0.46; 95% CI: −0.77, −0.16; I2 = 0.0%'))!;
    const late = plotFor(ye('8–12 weeks', 'SMD −0.58; 95% CI: −0.80, −0.37; I2 = 46.5%'))!;
    expect(mid.rows.filter((r) => !r.ref)).toHaveLength(2);
    expect(late.rows.filter((r) => !r.ref).map((r) => r.label)).toEqual(['Vas 2015']);
    const rows = plotFor(early())!.rows;
    expect(rows).toHaveLength(6);
    expect(rows.reduce((n, r) => n + r.weight, 0)).toBeCloseTo(37.1);
    expect(candidates(plotFor(jin()), plotFor(early()))?.map((m) => m.left.label)).toEqual([
      'Martin 2006',
      'Karatay 2018',
    ]);
  });
  it('does not assign individual weights to a network estimate', () => {
    const network = plotFor(
      finding('42620831', 'MD −1.79 (−4.10, 0.52); SUCRA 0.50; rank 7', {
        timeframe: 'Post-treatment, study-specific endpoints',
        comparator: 'Medication alone',
        outcome_measure: 'Pain intensity',
        'subgroup.analysis': 'Network estimate',
      }),
    );
    expect(network?.rows).toEqual([]);
    expect(candidates(network, plotFor(jin()))).toBeUndefined();
  });
  it('rejects a stale statistic, different endpoint, treatment duration or document', () => {
    const entry = jin();
    entry.relation.roles[1].entity_slug = 'fatigue';
    expect(plotFor(entry)).toBeUndefined();
    const changed = early();
    changed.relation.scope!.timeframe = '5–6 weeks';
    expect(plotFor(changed)).toBeUndefined();
    const other = jin();
    other.source.source_url = 'https://pubmed.ncbi.nlm.nih.gov/41625751/';
    expect(plotFor(other)).toBeUndefined();
    expect(plotFor(ye('2–4 weeks', 'SMD −1.11'))).toBeUndefined();
  });
});
