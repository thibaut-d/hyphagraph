import { describe, it, expect } from 'vitest';
import en from '../../i18n/workbench/en.json';
import { mockWorkbench } from '../fixtures';
import {
  startScope,
  scopeStatus,
  requestChanges,
  returnCorrections,
  signCorrection,
  canReturn,
  type ScopeFile,
} from '../scopeRevision';

const copy = { lang: 'en' as const, t: (key: string) => en[key as keyof typeof en] };
const at = '2026-12-19T13:00:00Z';
const start = async () => startScope(await mockWorkbench.load(), copy, at);
const apply = (file: ScopeFile, note = 'Mention the observation control') => ({
  ...file,
  draft: { branch: file.incoming, note },
});
describe('Scoped comparison correction', () => {
  it('keeps one crossover trial apart from all sham evidence and preserves primary and secondary outcomes', async () => {
    const file = await start();
    expect(file.incoming).toMatchObject({
      randomized: 38,
      paired: 34,
      weeks: 8,
      comparator: 'srObservation',
      source: { id: 'PMID-40314996', page: 1066 },
    });
    expect(
      file.incoming.outcomes.map((o) => [o.id, o.role, o.difference, o.lower, o.upper]),
    ).toEqual([
      ['cold', 'srPrimary', 1.48, 0.28, 2.67],
      ['pain', 'srSecondary', 1.93, 0.75, 3.11],
    ]);
    for (const result of file.incoming.outcomes)
      expect(result.treatment - result.observation).toBeCloseTo(result.difference);
    expect(file.group.rows).toHaveLength(3);
    expect(file.group.branches).toHaveLength(2);
    expect(file.card.guidance.reference).toBe('R.106');
  });
  it('prevents one-sided corrections, skipping review and approving unsigned changes', async () => {
    const file = await start();
    for (const k of ['graph', 'card'])
      expect(() =>
        requestChanges({ ...file, instructions: { ...file.instructions, [k]: '  ' } }, at),
      ).toThrow();
    expect(() => signCorrection(file, 'approveGraph', 'too early', at)).toThrow();
    const sent = requestChanges(file, at);
    expect(scopeStatus(sent).lane).toBe('contribute');
    expect(() => requestChanges(sent, at)).toThrow();
    expect(() => returnCorrections(sent, at)).toThrow();
    expect(canReturn(apply(sent, '  '))).toBe(false);
    const returned = returnCorrections(apply(sent), at);
    expect(scopeStatus(returned).lane).toBe('review');
    expect(() => signCorrection(returned, 'approveCard', 'too early', at)).toThrow();
    expect(() => signCorrection(returned, 'approveGraph', ' ', at)).toThrow();
  });
  it('reopens both decisions on a second request and preserves earlier submissions and current reading', async () => {
    const file = await start();
    const original = structuredClone(file);
    const first = returnCorrections(apply(requestChanges(file, at)), at);
    const graph = signCorrection(first, 'approveGraph', 'different comparator', at);
    expect(scopeStatus(graph).stage).toBe('wording');
    const again = requestChanges(
      { ...graph, instructions: { ...graph.instructions, card: 'Also name the primary outcome' } },
      at,
    );
    expect(scopeStatus(again).request?.card).toBe('Also name the primary outcome');
    expect(canReturn(apply(again))).toBe(false);
    const revised = returnCorrections(apply(again, 'Cold sensitivity was primary'), at);
    expect(scopeStatus(revised).stage).toBe('submitted');
    const signed = signCorrection(
      signCorrection(revised, 'approveGraph', 'confirmed', at),
      'approveCard',
      'wording clear',
      at,
    );
    expect(scopeStatus(signed).lane).toBeUndefined();
    expect(scopeStatus(signed).submitted?.note).toBe('Cold sensitivity was primary');
    expect(signed.history[1]).toMatchObject({
      actor: 'contribute',
      revision: { note: 'Mention the observation control' },
    });
    expect(signed.history).toHaveLength(7);
    expect(() => requestChanges(signed, at)).toThrow();
    expect(signed.group).toEqual(original.group);
    expect(signed.card).toEqual(original.card);
    expect(file).toEqual(original);
  });
});
