import { describe, expect, it } from 'vitest';
import { mockWorkbench } from '../fixtures';
import { initialSelection, type Selection } from '../model';
import { project } from '../projection';
import { normalizeReportFocus, selectFinding } from '../reportSets';

describe('Selecting review findings across scientific readings', () => {
  it('keeps the active report only when the selected result cites it', async () => {
    const q = (await mockWorkbench.load()).questions.find((item) => item.key === 'acupuncture')!;
    const map = q.reviewMap!;
    const current: Selection = {
      ...initialSelection(q),
      participant: 'intensity',
      reviewLayer: 'reports',
      reportId: '15998750',
      compareReports: true,
      zoom: 1.4,
    };
    const zhang = normalizeReportFocus(map, { ...current, ...selectFinding(q, current, 'AC2') });
    expect(zhang).toMatchObject({ ...current, focus: 'AC2', node: 'zhang' });
    const review = normalizeReportFocus(map, { ...zhang, ...selectFinding(q, zhang, 'AC3') });
    expect(review).toMatchObject({
      reportId: undefined,
      compareReports: false,
      reviewLayer: 'reports',
      node: 'araya',
    });
    expect(() => selectFinding(q, current, 'unmapped')).toThrow('Unmapped review branch');
  });

  it('keeps an isolated projection and the selected participant role across criteria', async () => {
    const q = (await mockWorkbench.load()).questions.find((item) => item.key === 'acupuncture')!;
    const current: Selection = {
      ...initialSelection(q),
      participant: 'intensity',
      isolateOutcome: true,
    };
    const fatigue = { ...current, ...selectFinding(q, current, 'AC4') };
    expect(fatigue).toMatchObject({ participant: 'fatigueLevel', node: 'deare' });
    const graph = project(q, 'allEvidence', fatigue);
    expect(graph.nodes.filter((n) => n.role === 'outcome').map((n) => n.name)).toEqual([
      'fatigueLevel',
    ]);
    expect(new Set(graph.links.map((link) => link.assertion))).toEqual(new Set(['AC4']));
    expect(selectFinding(q, { ...current, participant: 'sham' }, 'AC4').participant).toBe('sham');
  });
});
