import { describe, it, expect } from 'vitest';
import en from '../../i18n/workbench/en.json';
import fr from '../../i18n/workbench/fr.json';
import { fibromyalgiaIndex as data } from '../fibromyalgiaIndex';
import {
  compareStudies,
  conceptQuery,
  sideTerms,
  topicForStudy,
  topicLink,
  scope,
} from '../conceptSearch';

const french = (key: string) => fr[key as keyof typeof fr];
const english = (key: string) => en[key as keyof typeof en];

describe('Concept comparison', () => {
  it('uses the correct arm, keeps imprecise sites outside the graph and preserves joint eligibility', () => {
    const { topics } = compareStudies(data, data.example);
    const [ja, lin, pr, se] = data.studies;
    const fm = topicForStudy(topics, ja)!;
    const sjo = topicForStudy(topics, pr)!;
    const fibres = topicForStudy(topics, ja, 'dgFibres')!;
    expect(fm.label).toBe('dxFm');
    expect(
      fm.groups.map(({ group, findings }) => [group.total, findings.map((f) => f.count)]),
    ).toEqual([
      [158, [139, 66]],
      [42, [35]],
    ]);
    expect(fm.gaps).toEqual(['lookupBurning']);
    expect(sjo.gaps).toEqual(['lookupBurning']);
    expect(fibres.gaps).toEqual(['dxFm', 'lookupBurning']);
    expect(fibres.groups[0].group.total).toBe(53);
    expect(fibres.groups[0].findings.map((f) => f.count)).toEqual([3, 45]);
    expect(topicForStudy(topics, se, 'sfnSjo')).toBe(sjo);
    expect(topicForStudy(topics, lin, 'sfnSjo')).toBe(fm);
    expect(sjo.groups[1].group).toBe(fibres.groups[1].group);
    expect(sjo.groups[1].group.subjects).toEqual(['sfnSjo', 'dgFibres']);
    expect(topicLink(fm, sjo)).toBe('cgPrReason');
    expect(topicLink(sjo, fibres)).toBe('cgSeReason');
    expect(topicLink(fm, fibres)).toBe('cgJaReason');
    expect(topicLink(fm, fm)).toBeUndefined();
  });
  it('prioritizes the requested topic and never infers an observation from group membership', () => {
    const { topics } = compareStudies(data, ['dgFibres', 'dxFatigue']);
    expect(topicForStudy(topics, data.studies[0])?.label).toBe('dgFibres');
    expect(topicForStudy(topics, data.studies[1])).toBeUndefined();
    const eligibility = compareStudies(data, ['sfnSjo', 'dgFibres']);
    expect(eligibility.complete).toHaveLength(1);
    expect(eligibility.topics).toEqual([]);
    const pair = compareStudies(data, ['dxFm', 'cxDry']);
    expect(topicForStudy(pair.topics, data.studies[0])).toBeUndefined();
    expect(topicForStudy(pair.topics, pair.first)?.groups[0].findings).toEqual([
      { term: 'cxDry', count: 35 },
    ]);
  });
  it('keeps observations within the indexed evidence and denominators in both languages', () => {
    for (const study of data.studies) {
      for (const group of study.groups) {
        for (const term of group.subjects) expect(study.reported).toContain(term);
        for (const { term, count, measure } of group.observations) {
          expect(scope(study, term)).not.toBe('outside');
          expect(count).toBeGreaterThanOrEqual(0);
          expect(count).toBeLessThanOrEqual(group.total);
          for (const translate of [french, english]) {
            expect(translate(group.population)).toContain('{{n}}');
            expect(translate(study.broader?.[term] ?? measure ?? term)).toBeTruthy();
            if (study.topicLink) expect(translate(study.topicLink.reason)).toBeTruthy();
          }
        }
      }
    }
  });
  it('keeps individual phrases intact, folds accents and reports every unresolved term', () => {
    const selection = conceptQuery(
      data,
      'Fibro, BRULURES DES EXTREMITES + fatigue; yeux secs, fatigue, inconnu',
      french,
    );
    expect(selection.terms).toEqual(data.example);
    expect(selection.unmatched).toEqual(['inconnu']);
    expect(selection.ready).toBe(false);
    expect(conceptQuery(data, 'Zhang, 2019', english).combined).toBe(false);
    expect(conceptQuery(data, 'Fatigue + yeux secs', french).ready).toBe(true);
    expect(conceptQuery(data, 'Sjogren, small fiber neuropathy, Dry eye', english).terms).toEqual([
      'sfnSjo',
      'dgFibres',
      'cxDry',
    ]);
    expect(conceptQuery(data, 'fatigue without burning', english).terms).toEqual([]);
    expect(() => compareStudies(data, ['dxFm', 'dxFm'])).toThrow();
    expect(() => compareStudies(data, ['dxFm', 'dxFatigue', 'other'])).toThrow();
  });
  it('never promotes a broader measure or a union of different papers to a shared finding', () => {
    const match = compareStudies(data, data.example);
    expect(match.complete).toHaveLength(0);
    expect(match.columns[0].cells).toEqual(['reported', 'broader', 'reported', 'outside']);
    expect(match.columns[3].cells).toEqual(['outside', 'broader', 'outside', 'reported']);
    expect(compareStudies(data, ['lookupBurning', 'cxDry']).complete).toHaveLength(0);
    expect(match.connections.map((item) => item.via)).toEqual(['sfnSjo', 'dxFm']);
    const route = match.connections[0];
    expect(sideTerms(route, route.sides[1], match.terms)).toEqual(['lookupBurning', 'cxDry']);
  });
  it('recomputes the first study, complete matches and relevant connections without changing the order', () => {
    const match = compareStudies(data, ['cxDry', 'dxFm']);
    expect(match.first.author).toBe('Lin');
    expect(match.columns[0].study.author).toBe('Jänsch');
    expect(match.complete).toHaveLength(1);
    const other = compareStudies(data, ['dxFatigue', 'dxFm']);
    expect(other.complete.map((col) => col.study.author)).toEqual(['Jänsch', 'Priori']);
    expect(other.connections).toEqual([]);
    expect(compareStudies(data, ['cxDry', 'dxFatigue']).complete).toEqual([]);
  });
});
