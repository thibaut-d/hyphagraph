import { describe, expect, it } from 'vitest';
import en from '../../i18n/workbench/en.json';
import { mockWorkbench } from '../fixtures';
import { impactGraph, recordImpact } from '../cardImpact';
import {
  activateVersion,
  decideVersion,
  receivePaper,
  startVersions,
  versionState,
} from '../cardVersions';

const copy = { lang: 'en' as const, t: (key: string) => en[key as keyof typeof en] };
const at = '2026-12-19T13:00:00Z';
const keep = { action: 'retain' as const, reason: 'Wording is scoped to the comparison' };
const reopen = { action: 'reopen' as const, reason: 'Check the population again' };
async function example() {
  return receivePaper(startVersions(await mockWorkbench.load(), copy), copy, at);
}

describe('Impact of an incoming review', () => {
  it('keeps both routes to a shared step and counts it once', async () => {
    const book = await example();
    const graph = impactGraph(book);
    expect(graph.direct).toEqual(['pain', 'fatigue']);
    expect(graph.indirect).toEqual(['options', 'explain']);
    expect(graph.pending).toHaveLength(4);
    expect(graph.routes('explain')).toEqual([
      { via: 'pain', passage: 'PMID-41919066-abstract-pain' },
      { via: 'fatigue', passage: 'PMID-41919066-abstract-fatigue' },
    ]);
    expect(graph.routes('options')).toEqual([graph.routes('pain')[0]]);
    expect(graph.previousFatigue.id).toBe('AC4');
    expect(book.boundaries.map((b) => b.id)).toEqual(['guidance', 'activity', 'referral']);
    for (const { source } of book.boundaries) expect(source.url).toContain('has-sante.fr');
    book.revision!.paper.fatigue.outcome = 'other';
    const narrower = impactGraph(book);
    expect(narrower.direct).toEqual(['pain']);
    expect(narrower.routes('explain')).toEqual(narrower.routes('pain'));
    expect(() => recordImpact(book, 'fatigue', keep, at)).toThrow();
  });
  it('rechecks only the step that reuses fatigue and retains prior reasons', async () => {
    const book = await example();
    const reviewed = recordImpact(recordImpact(book, 'options', keep, at), 'explain', keep, at);
    const changed = recordImpact(
      reviewed,
      'fatigue',
      { action: 'revise', reason: 'Check subgroup' },
      at,
    );
    const graph = impactGraph(changed);
    expect(graph.state('options').status).toBe('retain');
    expect(graph.state('explain')).toMatchObject({
      status: 'stale',
      current: undefined,
      changed: ['fatigue'],
    });
    expect(graph.state('explain').log[0].reason).toBe(keep.reason);
    expect(graph.pending).toEqual(['pain', 'explain']);
    const rechecked = recordImpact(changed, 'explain', keep, at);
    expect(impactGraph(rechecked).state('explain').log).toHaveLength(2);
    const reopened = recordImpact(rechecked, 'fatigue', reopen, at);
    expect(impactGraph(reopened).pending).toEqual(['pain', 'fatigue', 'explain']);
    expect(versionState(reopened).current).toBe(book.baseline);
    expect(book.impactDecisions).toEqual([]);
  });
  it('separates edition approval and activation from downstream assessments', async () => {
    const book = await example();
    const assessed = recordImpact(
      recordImpact(recordImpact(book, 'fatigue', keep, at), 'options', keep, at),
      'explain',
      keep,
      at,
    );
    expect(() => activateVersion(assessed, at)).toThrow();
    const approved = decideVersion(
      assessed,
      { kind: 'approve', checked: true, inspected: true, reason: 'Different controls' },
      at,
    );
    expect(impactGraph(approved).pending).toEqual(['options', 'explain']);
    expect(impactGraph(approved).state('explain').changed).toEqual(['pain']);
    expect(versionState(approved).current).toBe(book.baseline);
    const switched = activateVersion(recordImpact(approved, 'options', keep, at), at);
    expect(impactGraph(switched).pending).toEqual(['options', 'explain']);
    expect(impactGraph(switched).state('fatigue').status).toBe('retain');
    expect(versionState(switched).current.number).toBe(2);
  });
  it('rejects absent sources, bypasses of edition review and invalid transitions', async () => {
    const baseline = startVersions(await mockWorkbench.load(), copy);
    expect(() => impactGraph(baseline)).toThrow();
    const book = await example();
    expect(() => recordImpact(book, 'pain', keep, at)).toThrow();
    for (const entry of [reopen, { reason: 'Unknown' }, { ...keep, reason: '   ' }])
      expect(() => recordImpact(book, 'options', entry, at)).toThrow();
    const waiting = recordImpact(book, 'options', { action: 'defer', reason: 'Need data' }, at);
    expect(impactGraph(waiting).pending).toContain('options');
    expect(() => recordImpact(waiting, 'options', keep, at)).toThrow();
    const again = recordImpact(waiting, 'options', reopen, at);
    expect(() => recordImpact(again, 'options', reopen, at)).toThrow();
    expect(impactGraph(recordImpact(again, 'options', keep, at)).state('options').status).toBe(
      'retain',
    );
  });
});
