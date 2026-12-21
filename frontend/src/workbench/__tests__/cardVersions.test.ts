import { describe, expect, it } from 'vitest';
import en from '../../i18n/workbench/en.json';
import { mockWorkbench } from '../fixtures';
import {
  startVersions,
  receivePaper,
  activateVersion,
  decideVersion,
  versionState,
  jin2026,
  impact,
  type ReviewChoice,
} from '../cardVersions';

const copy = { lang: 'en' as const, t: (key: string) => en[key as keyof typeof en] };
const at = '2026-12-19T13:00:00Z';
const yes: ReviewChoice = {
  kind: 'approve',
  checked: true,
  inspected: true,
  reason: 'Comparator kept separate',
};

describe('Practitioner card editions', () => {
  it('pins historical evidence and opens a single revision for a related but distinct comparison', async () => {
    const corpus = await mockWorkbench.load();
    const snapshot = JSON.stringify(corpus);
    const book = startVersions(corpus, copy);
    expect(book.study.q).not.toBe(corpus.questions.find((q) => q.key === 'acupuncture'));
    expect(book.group.rows).toContain(book.study.third);
    expect(impact(book, jin2026)).toEqual({
      related: true,
      differentControls: true,
      differentUnits: true,
    });
    for (const key of ['population', 'intervention', 'outcome']) {
      expect(impact(book, { ...jin2026, [key]: 'other' }).related).toBe(false);
    }
    const received = receivePaper(book, copy, at);
    expect(() => receivePaper(received, copy, at)).toThrow();
    expect(() => receivePaper(book, { ...copy, lang: 'fr' }, at)).toThrow();
    expect(received.revision?.edition.papers).toHaveLength(4);
    expect(received.revision?.paper.source.id).toBe('PMID-41919066');
    expect(received.items[2].sources).toEqual(book.items[2].sources);
    expect(received.items[0].citation).toContain('R.106');
    expect(book.events).toEqual([]);
    expect(JSON.stringify(corpus)).toBe(snapshot);
  });
  it('keeps the practitioner edition through defer and approval, then archives the original', async () => {
    const first = startVersions(await mockWorkbench.load(), copy);
    const incoming = receivePaper(first, copy, at);
    const waiting = decideVersion(
      incoming,
      { ...yes, kind: 'defer', inspected: false, checked: false },
      at,
    );
    const approved = decideVersion(waiting, yes, at);
    for (const book of [first, incoming, waiting, approved]) {
      expect(versionState(book).current).toBe(first.baseline);
      expect(versionState(book).current.papers).toHaveLength(3);
      expect(versionState(book).current.addition).toBeUndefined();
    }
    const changed = activateVersion(approved, at);
    expect(versionState(changed).current).toEqual({
      ...first.baseline,
      number: 2,
      addition: en.cvAddition,
      papers: [...first.baseline.papers, jin2026.source],
    });
    expect(changed.baseline).toEqual(first.baseline);
    expect(changed.events.map((e) => e.kind)).toEqual(['receive', 'defer', 'approve', 'activate']);
    expect(() => activateVersion(changed, at)).toThrow();
    expect(() => decideVersion(changed, yes, at)).toThrow();
  });
  it('prevents premature switches, missing checks and empty decisions', async () => {
    const first = startVersions(await mockWorkbench.load(), copy);
    const incoming = receivePaper(first, copy, at);
    expect(() => decideVersion(first, yes, at)).toThrow();
    for (const invalid of [{ inspected: false }, { checked: false }, { reason: '  ' }]) {
      expect(() => decideVersion(incoming, { ...yes, ...invalid }, at)).toThrow();
    }
    expect(() => activateVersion(first, at)).toThrow();
    expect(() => activateVersion(incoming, at)).toThrow();
    expect(() =>
      activateVersion(decideVersion(incoming, { ...yes, kind: 'defer' }, at), at),
    ).toThrow();
  });
});
