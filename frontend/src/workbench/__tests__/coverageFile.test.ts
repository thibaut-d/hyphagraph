import { describe, expect, it } from 'vitest';
import { type CoverageAction, coverageLane, updateCoverage } from '../coverageFile';
import {
  coeliacPath,
  direct,
  emptyFile,
  projectCoverage,
  studies,
  type GapFile,
  type PaperId,
} from '../coeliacEvidence';
import { fibromyalgiaDossier as dossier } from '../fibromyalgiaDossier';
import { resolvePath } from '../readingPaths';

const at = '2026-10-01T10:00:00Z';
const step = (file: GapFile, action: CoverageAction<PaperId>) =>
  updateCoverage(file, action, direct);
const origin = ['dgOpen', 'dxFm', 'dgFibres'];
const reported = step(emptyFile, { type: 'report', origin, at });
const selected = step(reported, { type: 'select', paper: 'lang' });
const submitted = step(selected, { type: 'submit', rechecked: false, at });
const approval = { type: 'approve', at, population: true, scope: true } as const;
const approved = step(submitted, approval);

describe('Coverage report', () => {
  it('deduplicates reports, requires evidence and rejects premature or partial decisions', () => {
    expect(step(reported, { type: 'report', origin, at })).toBe(reported);
    expect(step(reported, { type: 'submit', rechecked: false, at })).toBe(reported);
    expect(step(selected, approval)).toBe(selected);
    expect(step(submitted, { type: 'select', paper: 'brannagan' })).toBe(submitted);
    expect(step(submitted, { ...approval, population: false })).toBe(submitted);
    expect(step(submitted, { ...approval, scope: false })).toBe(submitted);
    expect(step(submitted, { type: 'apply', at })).toBe(submitted);
    expect(coverageLane(reported.stage)).toBe('contribute');
    expect(coverageLane(submitted.stage)).toBe('review');
    expect(coverageLane(approved.stage)).toBe('review');
  });
  it('keeps the original source list and requires verification after a return', () => {
    const returned = step(submitted, { type: 'return', at });
    expect(coverageLane(returned.stage)).toBe('contribute');
    const expanded = step(returned, { type: 'select', paper: 'brannagan' });
    expect(step(expanded, { type: 'submit', rechecked: false, at })).toBe(expanded);
    const again = step(expanded, { type: 'submit', rechecked: true, at });
    expect(again.history.map((event) => event.stage)).toEqual([
      'reported',
      'submitted',
      'changes',
      'submitted',
    ]);
    expect(again.history[1].papers).toEqual(['lang']);
    expect(again.history[3].papers).toEqual(['lang', 'brannagan']);
  });
  it('projects only selected evidence after application and leaves the other gap unresolved', () => {
    for (const file of [emptyFile, reported, selected, submitted, approved])
      expect(projectCoverage(dossier, file)).toBe(dossier);
    const applied = step(approved, { type: 'apply', at });
    expect(coverageLane(applied.stage)).toBeUndefined();
    const updated = projectCoverage(dossier, applied);
    const route = resolvePath(updated, coeliacPath(applied))!;
    expect(route.links[1].relation).toBe('sfnAlsoSeen');
    expect(route.links[1].group?.label).toBe('sfnAssociated');
    expect(route.links[1].article.readings).toEqual([studies.lang]);
    expect(resolvePath(dossier, coeliacPath(applied))).toBeUndefined();
    expect(route.links[1].group?.citation).toBeUndefined();
    expect(resolvePath(updated, ['dgOpen', 'dgFibres', 'sfnThyroid'])).toBeUndefined();
    for (const id of ['sfnDiabetes', 'sfnPre', 'sfnTs']) {
      const coverage = resolvePath(updated, ['dgOpen', 'dgFibres', id])?.links[0].group?.coverage;
      expect(coverage?.topics).toEqual(['sfnThyroid']);
      expect(coverage?.reportable).toBe(false);
    }
  });
});
