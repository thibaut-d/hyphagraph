import { describe, expect, it } from 'vitest';
import { discoveryOrigin, discoverySelection, publicReadingParams } from '../discoveryLinks';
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
