import { describe, expect, it } from 'vitest';
import {
  acupunctureDependencies as graph,
  deareReview,
  fatigueTrial,
  recordRetraction,
  simulatedDocument,
} from '../acupunctureRetraction';
import {
  canSign,
  caseProjection,
  linkFinding,
  readRevision,
  recordRecovery,
  recoveryQueue,
  unreadRevisions,
  type RetractionCase,
  projectDependencies,
  readerStatus,
  signDecisions,
  type Choices,
} from '../dependencies';

const at = '2026-12-19T10:00:00Z';
const choices: Choices = { painCard: 'warning', fatigueCard: 'suspended', summary: 'suspended' };

describe('Repair after a signed retraction', () => {
  const signed = signDecisions(graph, { ...recordRetraction(at), choices }, at);
  const linked = linkFinding(graph, signed, fatigueTrial, at);
  const approved = recordRecovery(graph, linked, 'fatigueCard', 'approve', at);
  const released = recordRecovery(graph, approved, 'fatigueCard', 'publish', at);
  const revised = recordRecovery(
    graph,
    recordRecovery(graph, released, 'summary', 'approve', at),
    'summary',
    'publish',
    at,
  );
  it('binds only the six-month fatigue row and preserves the earlier snapshots', () => {
    const current = caseProjection(graph, linked);
    expect(current.findings.map((f) => f.retained)).toEqual([
      [deareReview.id],
      [fatigueTrial.document],
    ]);
    expect(current.findings[1].citations.map((c) => c.passage)).toEqual([
      'SIM-A · F1',
      fatigueTrial.passage,
    ]);
    expect(caseProjection(graph, revised, 'original')).toEqual(projectDependencies(graph));
    expect(caseProjection(graph, revised, 'withdrawal')).toEqual(caseProjection(graph, signed));
    expect(graph.findings[1].citations).toHaveLength(1);
  });
  it('rejects premature, duplicate, excluded and incorrectly targeted links', () => {
    expect(() => linkFinding(graph, recordRetraction(at), fatigueTrial, at)).toThrow();
    expect(() => linkFinding(graph, linked, fatigueTrial, at)).toThrow();
    for (const change of [
      { document: simulatedDocument },
      { finding: 'pain' },
      { finding: 'missing' },
      { passage: 'SIM-A · F1' },
    ]) {
      expect(() => linkFinding(graph, signed, { ...fatigueTrial, ...change }, at)).toThrow();
    }
  });
  it('keeps new evidence private until publication and never reopens a dependent card automatically', () => {
    const statuses = (state: RetractionCase) =>
      caseProjection(graph, state).cards.map((c) => readerStatus(c, state));
    expect(statuses(approved)).toEqual(['warning', 'suspended', 'suspended']);
    expect(statuses(released)).toEqual(['warning', 'revised', 'suspended']);
    expect(statuses(revised)).toEqual(['warning', 'revised', 'revised']);
    expect(revised.choices).toEqual(choices);
    expect(revised.recovery?.events.map((e) => e.action)).toEqual([
      'approve',
      'publish',
      'approve',
      'publish',
    ]);
    expect(() => recordRecovery(graph, linked, 'fatigueCard', 'publish', at)).toThrow();
    expect(() => recordRecovery(graph, approved, 'summary', 'approve', at)).toThrow();
    expect(() => recordRecovery(graph, released, 'fatigueCard', 'publish', at)).toThrow();
    expect(() => recordRecovery(graph, released, 'painCard', 'approve', at)).toThrow();
  });
  it('blocks the summary if the pain card was also suspended', () => {
    const all = signDecisions(
      graph,
      { ...recordRetraction(at), choices: { ...choices, painCard: 'suspended' } },
      at,
    );
    const review = recordRecovery(
      graph,
      linkFinding(graph, all, fatigueTrial, at),
      'fatigueCard',
      'approve',
      at,
    );
    const after = recordRecovery(graph, review, 'fatigueCard', 'publish', at);
    expect(recoveryQueue(graph, after)[1].blocked).toBe('painCard');
    expect(() => recordRecovery(graph, after, 'summary', 'approve', at)).toThrow();
  });
  it('marks each released edition read separately and leaves its history intact', () => {
    expect(unreadRevisions(approved)).toEqual([]);
    expect(unreadRevisions(released)).toEqual(['fatigueCard']);
    expect(unreadRevisions(revised)).toEqual(['fatigueCard', 'summary']);
    const seen = readRevision(revised, 'fatigueCard');
    expect(readRevision(seen, 'fatigueCard')).toBe(seen);
    expect(unreadRevisions(seen)).toEqual(['summary']);
    expect(unreadRevisions(readRevision(seen, 'summary'))).toEqual([]);
    expect(seen.recovery?.events).toEqual(revised.recovery?.events);
  });
});

describe('Retraction dependencies', () => {
  it('excludes the exact document and preserves both the citation trail and earlier snapshot', () => {
    const original = projectDependencies(graph);
    const projected = projectDependencies(graph, simulatedDocument);
    expect(original.findings.map((f) => f.retained.length)).toEqual([2, 1]);
    expect(projected.findings.map((f) => f.retained)).toEqual([[deareReview.id], []]);
    expect(projected.findings.map((f) => f.citations)).toEqual(
      original.findings.map((f) => f.citations),
    );
    expect(projected.findings[0].citations[0].passage).toBe(deareReview.passageId);
    expect(original.affected).toHaveLength(0);
    expect(projectDependencies(graph)).toEqual(original);
  });
  it('keeps both paths to a single affected synthesis and requires support for every outcome', () => {
    const { affected } = projectDependencies(graph, simulatedDocument);
    expect(affected.map((c) => [c.id, c.indirect, c.complete])).toEqual([
      ['painCard', false, true],
      ['fatigueCard', false, false],
      ['summary', true, false],
    ]);
    expect(affected[2].affected.map((path) => path.via)).toEqual([
      ['painCard', 'summary'],
      ['fatigueCard', 'summary'],
    ]);
  });
  it('ignores a sibling with no dependency and counts a document once across multiple passages', () => {
    const findings = [
      ...graph.findings,
      {
        id: 'other',
        citations: [
          { document: 'another', passage: '1' },
          { document: 'another', passage: '2' },
        ],
      },
    ];
    const cards = [...graph.cards, { id: 'otherCard', inputs: ['other'] }];
    const result = projectDependencies({ findings, cards }, simulatedDocument);
    expect(result.findings[2].retained).toEqual(['another']);
    expect(result.affected).toHaveLength(3);
    expect(readerStatus(result.cards[3], recordRetraction(at))).toBe('available');
  });
  it('rejects unknown documents, broken links, duplicate identifiers and cycles', () => {
    expect(() => projectDependencies(graph, 'SIM')).toThrow('Unlinked');
    for (const input of ['unknown', 'loop'])
      expect(() =>
        projectDependencies({ ...graph, cards: [{ id: 'loop', inputs: [input] }] }),
      ).toThrow();
    expect(() =>
      projectDependencies({ ...graph, cards: [...graph.cards, graph.cards[0]] }),
    ).toThrow('Duplicate');
  });
  it('does not publish drafts and refuses incomplete or unsupported warning decisions', () => {
    const after = projectDependencies(graph, simulatedDocument);
    expect(canSign(after, {})).toBe(false);
    expect(canSign(after, { ...choices, summary: 'warning' })).toBe(false);
    expect(canSign(after, { ...choices, fatigueCard: 'warning' })).toBe(false);
    expect(canSign(after, { ...choices, extra: 'warning' })).toBe(false);
    expect(canSign(after, { ...choices, painCard: 'suspended' })).toBe(true);
    expect(() => signDecisions(graph, recordRetraction(at), at)).toThrow('Invalid');
    const pending = { ...recordRetraction(at), choices };
    expect(after.cards.map((c) => readerStatus(c, pending))).toEqual([
      'pending',
      'pending',
      'pending',
    ]);
    const signed = signDecisions(graph, pending, at);
    expect(signed.signature).toEqual({ actor: 'local-reviewer', at });
    expect(after.cards.map((c) => readerStatus(c, signed))).toEqual([
      'warning',
      'suspended',
      'suspended',
    ]);
    expect(() => signDecisions(graph, signed, at)).toThrow('Invalid');
  });
});
