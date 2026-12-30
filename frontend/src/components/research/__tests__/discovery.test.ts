import { describe, expect, it } from 'vitest';
import { areas, discoveryPath, discoveryView, goals, routes, tagged } from '../discovery';
import { studyTopics } from '../studyReading';

function visit(params: Parameters<typeof discoveryPath>[1], physician = false) {
  const url = new URL(discoveryPath(physician, params), 'https://example.test');
  expect(url.searchParams.get('mode')).toBe(
    physician ? 'physician' : Object.keys(params ?? {}).length ? null : 'research',
  );
  const view = discoveryView(url.searchParams);
  expect(view.invalid).toBe(false);
  return view;
}

describe('Progressive discovery', () => {
  it.each([true, false])(
    'reaches every study exactly once in either order (physician=%s)',
    (physician) => {
      const studies = studyTopics()
        .map((s) => s.slug)
        .sort();
      for (const first of ['need', undefined]) {
        const found: string[] = [];
        const root = visit({}, physician);
        for (const start of first ? goals : Object.keys(areas)) {
          const step = visit(first ? { goal: start } : { area: start }, physician);
          expect(step.results).toHaveLength((first ? root.byGoal : root.byArea).get(start)!);
          for (const [other, count] of first ? step.byArea : step.byGoal) {
            const choice = { area: first ? other : start, goal: first ? start : other, first };
            const next = visit(choice, physician);
            expect(next.needFirst).toBe(!!first);
            expect(next.results).toHaveLength(count);
            if (next.results.length <= 10 || next.facets.size <= 1) {
              found.push(...next.results.map((e) => e.slug));
              continue;
            }
            expect(visit({ ...choice, facet: 'all' }, physician).results).toEqual(next.results);
            for (const [facet, n] of next.facets) {
              const last = visit({ ...choice, facet }, physician);
              expect(last.results).toHaveLength(n);
              found.push(...last.results.map((e) => e.slug));
            }
          }
        }
        expect(found.sort()).toEqual(studies);
      }
    },
  );
  it('only offers relevant, bilingual entry questions with distinct existing readings', () => {
    expect(new Set(routes.map((r) => r.id)).size).toBe(routes.length);
    for (const entry of routes) {
      expect(entry.fr && entry.en).toBeTruthy();
      const items = visit({ area: entry.area, facet: entry.id }).results;
      expect(items.length).toBeGreaterThan(1);
      expect(new Set(items.map((x) => x.slug)).size).toBe(items.length);
      expect(items.every((x) => tagged(x).area === entry.area)).toBe(true);
    }
    expect(visit({ area: 'back-pain', facet: 'back-pain-retractions' }).results).toHaveLength(7);
    // The broad chronic-pain graph is distinct from its study entities.
    expect(areas['chronic-pain'].topic).toBe('chronic-pain');
    const chronic = visit({ area: 'chronic-pain' }).results;
    expect(chronic).toHaveLength(26);
    expect(chronic.map((topic) => topic.slug)).not.toContain(areas['chronic-pain'].topic);
    for (const [area, { topic }] of Object.entries(areas)) {
      if (area === 'chronic-pain') continue;
      expect(studyTopics().some((s) => s.slug === topic)).toBe(true);
    }
  });
  it.each([
    'area=toString',
    'goal=all',
    'area=migraine&facet=fibromyalgia-daily-life',
    'goal=graph&area=migraine',
    'area=migraine&goal=treatments&facet=not-found',
  ])('rejects inconsistent links %s', (search) => {
    expect(discoveryView(new URLSearchParams(search)).invalid).toBe(true);
  });
});
