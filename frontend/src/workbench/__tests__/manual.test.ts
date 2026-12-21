import { it, expect, describe } from 'vitest';
import { mockWorkbench } from '../fixtures';
import {
  beginLink,
  startDraft,
  currentLinks,
  anotherSource,
  canAssess,
  compareReadings,
  currentComparisons,
  recordComparison,
  readingsFor,
  extendFrom,
  fixedEndpoints,
  manualNetwork,
  recordIssue,
  recordLink,
  draftFile,
  usablePassage,
  type ManualDraft,
  type ManualPassage,
} from '../manual';

const passage: ManualPassage = {
  origin: 'author',
  reference: 'Author, Paper 2026',
  locator: 'Table 1',
  excerpt: 'A may affect B under C.',
  url: 'https://example.org/study#page=1',
};
const input: ManualDraft = {
  ...startDraft(),
  step: 'relation',
  question: 'When might A affect B?',
  passage,
  link: { subject: 'A', predicate: 'may affect', object: 'B', condition: 'C', exception: 'D' },
};
const at = '2026-12-18T10:00:00Z';

describe('Manual evidence from multiple publications', () => {
  it('can flag a contradictory count without inventing a second publication or resolving the count', async () => {
    const sources = (await mockWorkbench.load()).manualPassages!;
    const parts = sources.filter((s) => s.id === 'PMID-39165909' && s.page);
    expect(parts.map((s) => s.page)).toEqual([6, 12]);
    expect(new Set(parts.map((s) => s.passageId)).size).toBe(2);
    const first = recordLink(
      {
        ...input,
        passage: { origin: 'library', source: parts[0] },
        link: { ...input.link, predicate: '8 trials' },
      },
      at,
    );
    const second = recordLink(
      {
        ...anotherSource(first, 1),
        step: 'relation',
        passage: { origin: 'library', source: parts[1] },
        link: { ...input.link, predicate: '9 trials' },
      },
      at,
    );
    const annotated = recordComparison(
      {
        ...compareReadings(second, 1, 2),
        assessment: { ids: [1, 2], kind: 'contradiction', reason: 'Text and table disagree.' },
      },
      at,
    );
    const file = draftFile(annotated);
    expect(file.statements.map((s) => s.predicate)).toEqual(['8 trials', '9 trials']);
    expect(file.comparisons).toMatchObject([
      { kind: 'contradiction', actor: 'local-author', stale: false },
    ]);
    expect(file.validation).toBe('unreviewed');
  });

  async function threeReadings() {
    const sources = (await mockWorkbench.load()).manualPassages!;
    const paper = (pmid: string): ManualPassage => ({
      origin: 'library',
      source: sources.find((s) => s.id === 'PMID-' + pmid)!,
    });
    const first = recordLink({ ...input, passage: paper('23728665') }, at);
    const add = (draft: ManualDraft, pmid: string, predicate: string) => {
      const next = anotherSource(draft, 1);
      expect(next.passage).toBeUndefined();
      expect(next.link).toEqual({
        subject: 'A',
        object: 'B',
        predicate: '',
        condition: '',
        exception: '',
      });
      return recordLink(
        { ...next, step: 'relation', passage: paper(pmid), link: { ...next.link, predicate } },
        at,
      );
    };
    return add(add(first, '30787631', 'reduction'), '39165909', 'limited clinical importance');
  }
  it('only reuses both IDs deliberately, without copying evidence or creating a verdict', async () => {
    const d = await threeReadings();
    const file = draftFile(d);
    expect(file.concepts).toHaveLength(2);
    expect(file.statements).toHaveLength(3);
    expect(file.comparisons).toEqual([]);
    expect(file.statements.map((s) => s.endpoints)).toEqual(
      Array(3).fill(d.revisions[0].endpoints),
    );
    expect(readingsFor(currentLinks(d), d.revisions[0])).toHaveLength(3);
    expect(
      file.statements.map((s) => s.passage.origin === 'library' && s.passage.source.id),
    ).toEqual(['PMID-23728665', 'PMID-30787631', 'PMID-39165909']);
    const next = anotherSource(d, 1);
    expect(recordIssue({ ...next, passage, link: { ...input.link, object: 'Other' } })).toBe(
      'networkLocked',
    );
    const edit = beginLink(d, d.revisions[0]);
    expect(recordIssue({ ...edit, link: { ...input.link, alternative: 'Other' } })).toBe(
      'networkLocked',
    );
    const unrelated = recordLink(
      { ...beginLink(d), step: 'relation', passage, link: input.link },
      at,
    );
    expect(() => compareReadings(unrelated, 1, 4)).toThrow();
    expect(() => compareReadings(d, 2, 2)).toThrow();
    const fork = recordLink({ ...input, link: { ...input.link, alternative: 'Other' } }, at);
    expect(() => anotherSource(fork, 1)).toThrow();
  });
  it('requires an explicit reason, keeps assessments pair-specific and reopens only affected comparisons', async () => {
    const draft = await threeReadings();
    const first = compareReadings(draft, 2, 1);
    expect(canAssess(first)).toBe(false);
    expect(() =>
      recordComparison(
        { ...first, assessment: { ids: [1, 2], kind: 'contradiction', reason: ' ' } },
        at,
      ),
    ).toThrow();
    const one = recordComparison(
      { ...first, assessment: { ids: [1, 2], kind: 'divergence', reason: 'Different scale' } },
      at,
    );
    expect(canAssess(compareReadings(one, 1, 2))).toBe(false);
    const both = recordComparison(
      {
        ...compareReadings(one, 2, 3),
        assessment: { ids: [2, 3], kind: 'incomparable', reason: 'Different question' },
      },
      at,
    );
    const edited = recordLink(
      {
        ...beginLink(both, both.revisions[0]),
        link: { ...input.link, condition: 'Earlier follow-up' },
      },
      at,
    );
    expect(draftFile(edited).comparisons).toMatchObject([
      { ids: [1, 2], kind: 'divergence', versions: [1, 1], stale: true },
      { ids: [2, 3], kind: 'incomparable', stale: false },
    ]);
    const open = compareReadings(edited, 1, 2);
    expect(open.assessment?.kind).toBeUndefined();
    expect(open.assessment?.reason).toBe('');
    const revised = recordComparison(
      { ...open, assessment: { ids: [1, 2], kind: 'agreement', reason: 'Consistent direction' } },
      at,
    );
    expect(revised.comparisons).toHaveLength(3);
    expect(currentComparisons(revised)).toHaveLength(2);
    expect(currentComparisons(revised)[0]).toMatchObject({
      kind: 'agreement',
      versions: [2, 1],
      stale: false,
    });
    expect(draftFile(revised).validation).toBe('unreviewed');
  });
});

describe('Manual construction', () => {
  it('requires a question, exact passage, citation, locator and both endpoints before drawing a graph', () => {
    for (const draft of [
      { ...input, question: '   ' },
      { ...input, passage: undefined },
      ...['reference', 'excerpt', 'locator'].map((k) => ({
        ...input,
        passage: { ...passage, [k]: ' ' },
      })),
      ...['subject', 'object', 'predicate'].map((k) => ({
        ...input,
        link: { ...input.link, [k]: ' ' },
      })),
    ]) {
      expect(recordIssue(draft)).toBe('authorRequired');
      expect(() => recordLink(draft, at)).toThrow();
    }
    for (const url of [
      'javascript:alert(1)',
      'http://example.org',
      'https://user:pass@example.org',
      'not a URL',
    ])
      expect(usablePassage({ ...passage, url })).toBe(false);
    expect(usablePassage({ ...passage, url: '' })).toBe(true);
  });

  it('keeps original wording and provenance distinct from an amended human reading', async () => {
    const corpus = await mockWorkbench.load();
    const before = JSON.stringify(corpus);
    const source = corpus.manualPassages![0];
    const first = recordLink({ ...input, passage: { origin: 'library', source } }, at);
    const edit = beginLink(first, first.revisions[0]);
    expect(recordIssue(edit)).toBe('authorNoChange');
    const revised = recordLink({ ...edit, link: { ...edit.link, predicate: 'may request' } }, at);
    expect(revised.revisions[0]).toEqual(first.revisions[0]);
    expect(revised.revisions).toHaveLength(2);
    const file = draftFile(revised);
    expect(file.statements).toHaveLength(1);
    expect(file.statements[0]).toMatchObject({
      id: 1,
      version: 2,
      actor: 'local-author',
      condition: 'C',
      exception: 'D',
      predicate: 'may request',
      passage: { origin: 'library', source: { excerpt: source.excerpt, page: 6 } },
    });
    expect(file.validation).toBe('unreviewed');
    expect(JSON.stringify(file)).not.toContain('may affect');
    expect(JSON.stringify(corpus)).toBe(before);
  });

  it('does not silently merge similarly worded claims or suppress contradictory statements', () => {
    const first = recordLink(input, at);
    const add = beginLink(first);
    expect(add.passage).toBeUndefined();
    expect(add.link.subject).toBe('');
    const next = { ...add, step: 'relation' as const, passage, link: input.link };
    expect(recordIssue(next)).toBe('authorDuplicate');
    const independent = recordLink(
      { ...next, passage: { ...passage, reference: 'Different paper' } },
      at,
    );
    const opposed = recordLink(
      {
        ...next,
        revisions: independent.revisions,
        link: { ...input.link, predicate: 'does not affect' },
        passage: { ...passage, excerpt: 'No effect.' },
      },
      at,
    );
    expect(currentLinks(opposed).map((r) => [r.id, r.link.predicate])).toEqual([
      [1, 'may affect'],
      [2, 'may affect'],
      [3, 'does not affect'],
    ]);
    const network = manualNetwork(opposed);
    expect(network.roots.map((c) => c.label)).toEqual(['A', 'A', 'A']);
    expect(network.concepts.size).toBe(6);
    expect(() =>
      recordLink({ ...next, editing: 99, link: { ...input.link, object: 'E' } }, at),
    ).toThrow(/Unknown/);
  });

  it('only extends a known concept, with a new source selection and two distinct options', () => {
    const first = recordLink(input, at);
    expect(() => extendFrom(first, 'unknown')).toThrow(/Unknown/);
    const next = extendFrom(first, first.revisions[0].endpoints.object);
    expect(next.link.subject).toBe('B');
    expect(next.passage).toBeUndefined();
    const draft = { ...next, passage, link: { ...next.link, predicate: 'from', object: 'X' } };
    const issue = (alternative: string, subject = 'B') =>
      recordIssue({ ...draft, link: { ...draft.link, alternative, subject } });
    expect(issue('   ')).toBe('authorRequired');
    expect(issue(' X ')).toBe('networkDistinct');
    expect(issue('Y', 'Z')).toBe('networkLocked');
    expect(issue('Y')).toBeUndefined();
  });

  it('keeps both attachments on their own option through an amendment and the draft download', async () => {
    const [initial, choice] = (await mockWorkbench.load()).manualPassages!;
    expect(initial.id).toBe(choice.id);
    expect(initial.passageId).not.toBe(choice.passageId);
    const first = recordLink({ ...input, passage: { origin: 'library', source: initial } }, at);
    const attach = (
      d: ManualDraft,
      from: string,
      predicate: string,
      object: string,
      alternative?: string,
    ) => {
      const next = extendFrom(d, from);
      return recordLink(
        {
          ...next,
          step: 'relation',
          passage: { origin: 'library', source: choice },
          link: { ...next.link, predicate, object, alternative },
        },
        at,
      );
    };
    const fork = attach(first, first.revisions[0].endpoints.object, 'from', 'Clinic', 'Hospital');
    const branch = fork.revisions[1];
    const left = attach(fork, branch.endpoints.object, 'requires', 'Form');
    const both = attach(left, branch.endpoints.alternative!, 'requires', 'Letter');
    const edit = beginLink(both, branch);
    expect([...fixedEndpoints(edit)]).toEqual(['subject', 'object', 'alternative']);
    for (const change of [{ object: 'Other' }, { alternative: undefined }, { subject: 'Other' }]) {
      expect(recordIssue({ ...edit, link: { ...edit.link, ...change } })).toBe('networkLocked');
    }
    const revised = recordLink({ ...edit, link: { ...edit.link, condition: 'by type' } }, at);
    const { roots, outgoing } = manualNetwork(revised);
    expect(roots.map((c) => c.label)).toEqual(['A']);
    expect(outgoing.get(branch.endpoints.object)?.map((r) => r.link.object)).toEqual(['Form']);
    expect(outgoing.get(branch.endpoints.alternative!)?.map((r) => r.link.object)).toEqual([
      'Letter',
    ]);
    expect(revised.revisions[1].link.condition).toBe('');
    const file = draftFile(revised);
    expect(file.concepts).toHaveLength(6);
    expect(file.statements).toHaveLength(4);
    const [start, options, form, letter] = file.statements;
    expect(options).toMatchObject({
      operator: 'any_of',
      version: 2,
      endpoints: branch.endpoints,
      condition: 'by type',
    });
    expect(start.endpoints.object).toBe(options.endpoints.subject);
    expect(form.endpoints.subject).toBe(options.endpoints.object);
    expect(letter.endpoints.subject).toBe(options.endpoints.alternative);
    expect(letter.passage).toEqual({ origin: 'library', source: choice });
  });
});
