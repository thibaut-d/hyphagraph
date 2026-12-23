import { describe, expect, it } from 'vitest';
import { candidates, citationFor, plotFor } from '../contributions';
import type { Finding } from '../comparison';
import type { TrialExplanation } from '../../../api/trialEvidence';
import { primaryCheck, bindTrial } from '../primaryReport';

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
  it.each(['Karatay 2018', 'Martin 2006'])(
    'requests a shared primary publication for %s regardless of order',
    (label) => {
      const { left, right } = pairs.find((p) => p.left.label === label)!;
      const selection = primaryCheck(a, left, b, right)!;
      expect(selection.pmid).toBe(label === 'Karatay 2018' ? '29220534' : '16770975');
      expect(primaryCheck(b, right, a, left)).toEqual(selection);
    },
  );
  it('rejects mismatched arms and stale rows', () => {
    const { left, right } = pairs[0];
    expect(primaryCheck(a, left, b, pairs[1].right)).toBeUndefined();
    expect(primaryCheck(a, left, b, { ...right })).toBeUndefined();
    const wrong = { ...left, arms: [24, 25] as [number, number] };
    expect(primaryCheck({ ...a, rows: [wrong] }, wrong, b, right)).toBeUndefined();
  });
  it('requires an unambiguous outcome, visit scope and matching published row', () => {
    const { left, right } = pairs[0];
    const selection = primaryCheck(a, left, b, right)!;
    const label = { en: 'Pain', fr: 'Douleur' };
    const figures = selection.sources.map(({ row, plot }) => ({
      review: plot.pmid,
      figure: plot.figure,
      subgroup: plot.timeframe ?? null,
      author: 'author',
      reference: row.ref!,
      smd: row.smd,
      link: row.arms ? ('explicit' as const) : ('candidate' as const),
      method: 'endpoint_d' as const,
      changes: null,
      change_visit: null,
    }));
    const contrast = {
      measure: 'score',
      intervention: 'treatment',
      comparator: 'control',
      default_visit: 'end',
      check_visits: ['end'],
      figures,
      caveat: label,
    };
    const result: TrialExplanation = {
      trial: {
        pmid: selection.pmid,
        doi: selection.doi,
        design: label,
        revision: 1,
        duration: { sessions: 6, min_weeks: 2, max_weeks: 3 },
        arms: { treatment: { label, size: 25 }, control: { label, size: 24 } },
        measures: {
          score: {
            label,
            outcome: 'pain',
            instrument: 'fiq_pain',
            visits: {},
            row: 'Pain',
            table: 3,
            page: 755,
          },
        },
        contrasts: { first: contrast },
      },
      validation: 'unreviewed',
      checks: { first: {} },
    };
    expect(bindTrial(selection, result)?.contrast).toEqual(contrast);
    expect(
      bindTrial(primaryCheck(a, left, { ...b, timeframe: '5–6 weeks' }, right)!, result),
    ).toBeUndefined();
    result.trial.contrasts.second = contrast;
    expect(bindTrial(selection, result)).toBeUndefined();
    delete result.trial.contrasts.second;
    result.trial.measures.score.outcome = 'fatigue';
    expect(bindTrial(selection, result)).toBeUndefined();
    result.trial.measures.score.outcome = 'pain';
    figures[0].smd += 0.1;
    expect(bindTrial(selection, result)).toBeUndefined();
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
