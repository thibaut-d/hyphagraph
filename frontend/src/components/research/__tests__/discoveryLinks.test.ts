import { describe, expect, it } from 'vitest';
import {
  clinicalListOrigin,
  discoveryOrigin,
  discoverySelection,
  publicReadingParams,
} from '../discoveryLinks';
import { physicianQuery } from '../guidanceNavigation';
import { topicQuery, topicReturn } from '../topicNavigation';

const selection = {
  area: 'migraine',
  goal: 'treatment',
  first: 'need',
  facet: 'prevention',
  catalog: '',
};
const privateKeys = { review: 'secret', prepare: 'secret', work: '1', resume: 'private' };

describe('Public discovery links', () => {
  const practice = {
    mode: 'physician',
    area: 'endometriosis',
    goal: 'practice',
    first: 'need',
    facet: 'endometriosis-pain-treatment',
  };
  const topic = { ...practice, topic: 'hormonal-suppression' };
  it.each([
    'mode=physician&area=endometriosis&goal=practice&facet=treat&clinicalLevel=focused',
    'mode=physician&q=period+pain&clinicalTheme=endometriosis',
    'mode=physician&q=pelvic+pain',
  ])('keeps only the public list and scroll key on a study round trip from %s', (clinicalList) => {
    const state = {
      clinicalList: clinicalList + '&review=private&resume=private',
      clinicalSource: 'list-entry',
      ...privateKeys,
    };
    const card = new URLSearchParams(practice);
    const study = new URLSearchParams(topic);
    const forward = clinicalListOrigin(card, state);
    expect(forward).toEqual({ clinicalList, clinicalSource: 'list-entry' });
    expect(clinicalListOrigin(study, forward)).toEqual(forward);
    expect(Object.fromEntries(study)).toEqual(topic);
    expect(Object.fromEntries(card)).toEqual(practice);
  });

  it('does not infer a list on direct, unrelated or circular navigation', () => {
    const study = new URLSearchParams(topic);
    const state = { clinicalList: 'mode=physician&goal=practice' };
    expect(clinicalListOrigin(study, null)).toBeUndefined();
    expect(clinicalListOrigin(study, { clinicalList: study.toString() })).toBeUndefined();
    expect(
      clinicalListOrigin(study, { clinicalList: new URLSearchParams(practice).toString() }),
    ).toBeUndefined();
    expect(
      clinicalListOrigin(new URLSearchParams({ ...topic, mode: 'research' }), state),
    ).toBeUndefined();
    expect(
      clinicalListOrigin(new URLSearchParams({ ...topic, goal: 'consultation' }), state),
    ).toBeUndefined();
    expect(
      clinicalListOrigin(new URLSearchParams('mode=physician&topic=pain'), state),
    ).toBeUndefined();
  });

  it('distinguishes an open catalogue from a closed one and accepts only need-first order', () => {
    expect(discoverySelection(new URLSearchParams('catalog=&first=need'))).toEqual({
      catalog: '',
      first: 'need',
    });
    expect(discoverySelection(new URLSearchParams('area=pain&first=topic&goal='))).toEqual({
      area: 'pain',
    });
    expect(discoveryOrigin(new URLSearchParams('topic=migraine&q=headache'))).toBeUndefined();
  });

  it('keeps the concept query separate and copies only discovery values into a related topic', () => {
    const params = new URLSearchParams({
      ...selection,
      catalog: 'école & sport + sommeil',
      q: 'a+b',
      topic: 't',
      claim: 'x',
      ...privateKeys,
    });
    expect(discoveryOrigin(params)).toEqual({
      ...selection,
      catalog: params.get('catalog'),
      q: 'a+b',
    });
    const query = topicQuery('t', params);
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
      topic: 't',
      ...selection,
      catalog: 'école & sport + sommeil',
      q: 'a+b',
    });
    expect(topicReturn({ researchTopic: query + '&review=other' }, 't')).toBe('/?' + query);
    expect(params.get('claim')).toBe('x');
  });

  it('keeps a guide detour bound to the physician question and excludes review data', () => {
    const source = { mode: 'physician', topic: 'pain', context: 'sleep', ...selection, q: 'sleep' };
    const path = new URLSearchParams({ ...source, ...privateKeys, filters: 'secret' });
    expect(physicianQuery(path.toString())).toBe(new URLSearchParams(source).toString());
  });

  it('carries the public graph state without forwarding editorial and private query values', () => {
    const publicKeys = {
      topic: 'pain',
      node: 'target:sleep',
      view: 'graph',
      claim: 'a',
      relation: 'b',
    };
    const params = new URLSearchParams({
      ...publicKeys,
      ...selection,
      ...privateKeys,
      fromReview: 'secret',
      privateData: 'secret',
    });
    expect(Object.fromEntries(publicReadingParams(params))).toEqual({
      ...publicKeys,
      ...selection,
    });
  });
});
