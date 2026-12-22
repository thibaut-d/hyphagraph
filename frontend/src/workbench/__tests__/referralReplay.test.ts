import { describe, expect, it } from 'vitest';
import { mockWorkbench } from '../fixtures';
import { referralReplay } from '../referralReplay';
import recorded from '../referralReplay.json';
import { initialSelection, switchReading } from '../model';
import { project } from '../projection';
import { sharedChoice } from '../overlap';

describe('Recorded KW-07 choice', () => {
  it('keeps both indexed passages on the root and the abridged branch on each document', async () => {
    const {
      questions: [q],
      manualPassages,
    } = await mockWorkbench.load();
    const [root, ...others] = q.assertions;
    expect(q.rootId).toBe(root.id);
    expect(root.source.excerpt).toBe(manualPassages![0].excerpt);
    expect(root.source.continuation).toBe(manualPassages![1].excerpt);
    expect(others.every((a) => a.source.branchContext === root.source.continuation)).toBe(true);
    const pin = { ...initialSelection(q), expanded: [], pins: ['R18'], focus: 'R18' };
    const s = switchReading(switchReading(pin, 'practitioner'), 'researcher');
    expect(sharedChoice(q, project(q, 'allEvidence', s))?.groups.map((g) => g.id)).toEqual([
      'R17',
      'R18',
    ]);
    expect(project(q, 'approvedOnly', s).nodes).toHaveLength(0);
  });

  it.each(['strengthened', 'crossed', 'membership', 'anchors'])(
    'rejects a %s replay',
    async (fault) => {
      const {
        questions: [q],
      } = await mockWorkbench.load();
      const graph = structuredClone(recorded);
      if (fault === 'strengthened') graph.modality = 'must';
      if (fault === 'crossed') graph.links[4].start = 'h:sdc';
      if (fault === 'membership') graph.groups[1].participants[0] = 'h:sdc';
      if (fault === 'anchors') graph.groups[1].anchors[0] = 'sim:excerpt:0';
      const descriptions = Object.fromEntries(q.branches.map((b) => [b.term.name, b.explanation!]));
      expect(() => referralReplay(q.assertions, descriptions, graph)).toThrow(
        'Unsupported referral projection',
      );
    },
  );
});
