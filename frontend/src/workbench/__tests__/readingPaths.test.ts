import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fibromyalgiaDossier as dossier } from '../fibromyalgiaDossier';
import { pathKeys, resolvePath, useReadingPaths } from '../readingPaths';

const via = ['dgOpen', 'dxFm', 'dgFibres', 'sfnSjo', 'sfnIg'];
const direct = ['dgOpen', 'dxFm', 'dgFibres', 'sfnIg'];
const key = 'hyphagraph:reading-paths:1:' + dossier.title;

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.removeItem(key);
});

describe('Dossier reading memory', () => {
  it('keeps research labels on replay and never joins a reference-only topic', () => {
    const start = ['dgOpen', 'dxFm', 'dgFibres'];
    for (const [id, relation] of [
      ['sfnTs', 'sfnHypothesis'],
      ['sfnPre', 'sfnDebated'],
    ]) {
      const route = resolvePath(dossier, [...start, id]);
      expect(route?.links[1].relation).toBe(relation);
      expect(route?.links[1].group?.label).toBe('sfnCauses');
      const mentions = route?.links[1].group?.coverage?.topics;
      expect(mentions).toEqual(['sfnCeliac', 'sfnThyroid']);
      for (const topic of mentions!)
        expect(resolvePath(dossier, [...start, topic])).toBeUndefined();
    }
  });

  it('resolves both directions and rejects skipped, cyclic and unknown connections', () => {
    const reverse = ['dgOpen', 'dgFibres', 'dxFm'];
    expect(pathKeys(resolvePath(dossier, reverse)!)).toEqual(reverse);
    for (const invalid of [
      ['dgOpen', 'dxFm', 'sfnIg'],
      [...reverse, 'dgFibres'],
      ['dgOpen', 'sfnSjo'],
      [...direct, 'missing'],
      null,
      {},
    ]) {
      expect(resolvePath(dossier, invalid)).toBeUndefined();
    }
  });

  it('uses only guide and article keys, merges recent prefixes and removes one route independently', () => {
    const { result } = renderHook(() => useReadingPaths(dossier));
    const a = resolvePath(dossier, via)!;
    const b = resolvePath(dossier, direct)!;
    act(() => {
      result.current.leave(a);
      result.current.leave({ ...a, links: [] });
      result.current.leave(b);
    });
    expect(result.current.recent.map(pathKeys)).toEqual([direct, via]);
    expect(sessionStorage.getItem(key)).toBeNull();
    act(() => result.current.toggle(a));
    act(() => result.current.toggle(b));
    expect(sessionStorage.getItem(key)).toBe(JSON.stringify([via, direct]));
    act(() => result.current.toggle(a));
    expect(sessionStorage.getItem(key)).toBe(JSON.stringify([direct]));
  });

  it('warns about malformed or expired routes and retains only current links', () => {
    sessionStorage.setItem(key, JSON.stringify([via, via, ['dgOpen', 'dxFm', 'sfnIg']]));
    const { result } = renderHook(() => useReadingPaths(dossier));
    expect(result.current.paths.map(pathKeys)).toEqual([via]);
    expect(result.current.warning).toBe('journeyOutdated');
    sessionStorage.setItem(key, '{');
    const invalid = renderHook(() => useReadingPaths(dossier));
    expect(invalid.result.current.warning).toBe('journeyOutdated');
    act(() => invalid.result.current.clear());
    expect(sessionStorage.getItem(key)).toBeNull();
    expect(invalid.result.current.warning).toBeUndefined();
  });

  it('reports blocked storage without promising a save or a deletion', () => {
    const denied = () => {
      throw new Error('Storage disabled');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementationOnce(denied);
    const { result } = renderHook(() => useReadingPaths(dossier));
    expect(result.current.warning).toBe('journeyUnavailable');
    const route = resolvePath(dossier, via)!;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(denied);
    act(() => result.current.toggle(route));
    expect(result.current.paths).toEqual([]);
    expect(result.current.warning).toBe('journeyUnavailable');
    act(() => result.current.toggle(route));
    expect(result.current.warning).toBeUndefined();
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementationOnce(denied);
    act(() => result.current.clear());
    expect(result.current.paths.map(pathKeys)).toEqual([via]);
    expect(result.current.warning).toBe('journeyUnavailable');
  });
});
