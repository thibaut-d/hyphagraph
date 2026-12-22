import { describe, expect, it } from 'vitest';
import en from '../../i18n/workbench/en.json';
import fr from '../../i18n/workbench/fr.json';
import { mockWorkbench } from '../fixtures';
import { packageFor, prepareFile, type GraphPackage, type Inputs } from '../interchange';
import {
  evidenceFor,
  evidenceScopes,
  initialSelection,
  readingState,
  switchReading,
  type Revision,
} from '../model';
import { sharedChoice } from '../overlap';
import { project } from '../projection';
import { questionSearch } from '../questionSearch';
import { unresolved } from '../reviewCase';
import example from './fixtures/referral.json';

type Case = (typeof example.cases)[number];

// Exercise the same search, selection, layout and serializer as the reader.
// The example contains independent expectations, never an alternative resolver.
async function resolve(input: Case, lang: 'en' | 'fr') {
  const corpus = await mockWorkbench.load();
  const labels = lang === 'fr' ? fr : en;
  const t = (id: string) => labels[id as keyof typeof labels];
  const { exactId: q } = questionSearch(corpus, input.focus, t);
  if (q?.key !== example.question_id) throw new Error('Unresolved question focus');
  const evidenceScope = evidenceScopes.find((key) => key === input.evidence_scope);
  if (!evidenceScope) throw new Error('Unknown evidence scope');
  const selection = {
    ...initialSelection(q),
    focus: input.focus,
    expanded: input.expanded,
    pins: input.pinned,
  };
  const request: Inputs = { corpus, q, selection, evidenceScope };
  return {
    ...request,
    graph: project(q, evidenceScope, selection),
    data: packageFor(request, lang, t, true),
    t,
  };
}

// Projection edge order has no semantics. Branch and step order belong to the pathway.
const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);

function checkLinks(data: GraphPackage, input: Case) {
  const visible = new Set(input.visible_revisions);
  const expected = example.expected_links.filter((link) => visible.has(link.revision_id));
  const links = data.relationships.map(({ id, from_id, to_id, predicate, audit_ref }) => ({
    id,
    from_id,
    to_id,
    predicate,
    revision_id: audit_ref,
  }));
  expect(links.sort(byId)).toEqual(expected.sort(byId));
  const endpoints = new Set(expected.flatMap((link) => [link.from_id, link.to_id]));
  expect(data.nodes.map((node) => node.id).sort()).toEqual([...endpoints].sort());
  return expected;
}

describe('Referral design contract', () => {
  it('keeps the source revision, branch owner and two distinct passage samples explicit', async () => {
    const { corpus, q } = await resolve(example.cases[0], 'en');
    const { document, assertions, anchors } = example;
    const root = assertions.find((a) => a.revision_id === example.root_revision_id)!;
    expect(root).toMatchObject({
      assertion_id: 'R17',
      kind: 'recommendation',
      modality: 'may',
      polarity: 'positive',
      roles: { actor: 'physician' },
      grade: { status: 'unverified' },
      exceptions: { status: 'unknown' },
      guard: { all_of: ['refractory_pain', 'adequate_level_1_care'] },
      choices: {
        selection_context: 'pain_type',
        any_of: [
          { option_id: 'sdc', destination: 'local_pain_service' },
          { option_id: 'specialist', destination: 'hospital_specialty_service' },
        ],
      },
    });
    expect(q).toMatchObject({
      operator: 'and',
      junction: 'or',
      predicate: 'permission',
      agreement: 'single',
      conditions: [{ name: 'adequate' }, { name: 'resistant' }],
    });
    expect(anchors.map((a) => a.anchor_id)).toEqual(root.anchor_ids);
    expect(anchors.map((a) => a.coverage)).toEqual(['excerpt', 'abridged']);
    for (const anchor of anchors) {
      expect(anchor.document_revision_id).toBe(document.revision_id);
      expect(anchor.verification).toBe('unverified');
      const passages = corpus.manualPassages?.filter((p) => p.passageId === anchor.anchor_id);
      expect(passages).toMatchObject([
        {
          id: document.id,
          page: anchor.page,
          language: document.language,
          url: expect.stringContaining('#page=6'),
          publication: {
            issuer: document.issuer,
            jurisdiction: document.jurisdiction,
            year: document.year,
          },
        },
      ]);
    }
    for (const a of assertions) {
      const reading = evidenceFor(q, a.assertion_id);
      expect(reading).toMatchObject({
        kind: a.kind,
        review: 'draft',
        source: { id: document.id, page: 6 },
      });
      expect(reading.source.excerpt.trim()).not.toBe('');
      expect(reading.weight).toBeUndefined();
      expect(reading.direction).toBeUndefined();
    }
    for (const [option, owner, id, documentRole, label] of [
      ['specialist', 'hospital', 'R18', 'liaison_letter', 'letter'],
      ['sdc', 'local', 'R19', 'request_form_annex_3', 'form'],
    ]) {
      expect(assertions.find((a) => a.assertion_id === id)).toMatchObject({
        applies_to: { revision_id: root.revision_id, option_id: option },
        roles: { document: documentRole },
        anchor_ids: [anchors[1].anchor_id],
      });
      expect(q.branches.find((b) => b.term.name === owner)).toMatchObject({
        id: root.assertion_id,
        detail: { id, term: { name: label } },
      });
    }
  });

  describe.each(['en', 'fr'] as const)('%s', (lang) => {
    it.each(example.cases)(
      '$name retains the selected revisions and the exact endpoints',
      async (input) => {
        const { q, corpus, selection, evidenceScope, graph, data, t } = await resolve(input, lang);
        expect(readingState(q, evidenceScope)).toBe(input.state);
        expect(data.manifest).toMatchObject({
          simulation: true,
          snapshot: example.snapshot_id,
          policy: example.policy_version,
          evidenceScope: input.evidence_scope,
          lang,
          rule: 'and',
          junction: 'or',
          nodes: input.nodes,
          links: input.relationships,
          sourceCount: input.state === 'empty' ? 0 : 1,
        });
        const held = q.assertions.filter((a) => a.policy[evidenceScope].status === 'hold');
        expect(held.map((a) => a.id).sort()).toEqual(input.held);
        for (const a of held) expect(a.policy[evidenceScope].reason).toBe('unknownGrade');
        expect([...graph.omitted].sort()).toEqual([...input.folded, ...input.held].sort());
        expect(data.manifest.omitted).toEqual(graph.omitted);
        expect(data.audit?.assertions.map((a) => a.id).sort()).toEqual(input.visible_revisions);
        const expected = checkLinks(data, input);
        expect(
          graph.links
            .map((link) => ({
              id: link.id,
              from_id: link.from,
              to_id: link.to,
              predicate: link.caption,
              revision_id: example.assertions.find((a) => a.assertion_id === link.assertion)
                ?.revision_id,
            }))
            .sort(byId),
        ).toEqual(expected);
        for (const mode of ['researcher', 'practitioner'] as const) {
          const view = switchReading({ ...selection, zoom: 1.4 }, mode);
          expect(view.focus).toBe(input.focus);
          expect(packageFor({ corpus, q, evidenceScope, selection: view }, lang, t, true)).toEqual(
            data,
          );
        }
        if (input.state === 'empty') {
          expect(data.manifest.omissionKind).toBe('unavailable');
          expect(data.references).toEqual([]);
          expect(sharedChoice(q, graph)).toBeUndefined();
          return;
        }
        expect(data.manifest.omissionKind).toBe('folded_details');
        expect(data.references.map((r) => r.id)).toEqual([example.document.id]);
        const choice = sharedChoice(q, graph)!;
        expect(choice.groups.map((g) => g.id).sort()).toEqual(
          data.audit?.assertions.map((a) => a.assertion).sort(),
        );
        for (const locator of data.references[0].locators) {
          expect(locator.url).toBe(evidenceFor(q, locator.assertion).source.url);
          expect(locator.page).toBe(6);
        }
        expect(data.references[0].locators.map((l) => l.assertion).sort()).toEqual(
          choice.groups.map((g) => g.id).sort(),
        );
      },
    );
  });

  it('detects a letter moved to the wrong service even with unchanged counts', async () => {
    const input = example.cases.find((c) => c.name === 'letter_pinned')!;
    const { data } = await resolve(input, 'fr');
    const corrupted = structuredClone(data);
    corrupted.relationships.find((r) => r.to_id === 'R18')!.from_id = 'local';
    expect(() => checkLinks(corrupted, input)).toThrow();
  });

  it('does not resolve a foreign question, missing assertion or unknown scope', async () => {
    const input = example.cases[0];
    await expect(resolve({ ...input, focus: 'F6' }, 'fr')).rejects.toThrow(
      'Unresolved question focus',
    );
    await expect(resolve({ ...input, evidence_scope: 'unknown' }, 'fr')).rejects.toThrow(
      'Unknown evidence scope',
    );
    const { q } = await resolve(input, 'en');
    expect(() => evidenceFor(q, 'R404')).toThrow('Unresolved assertion');
  });

  it('keeps the partial R17 comparison and H1 undo separate from the documentary selection', async () => {
    const { corpus, data, evidenceScope } = await resolve(example.cases[0], 'fr');
    const pair = corpus.pairs.find((item) => item.id === 'R17')!;
    expect(pair).toMatchObject({
      match: 'partial',
      branches: [
        { name: 'local', arms: ['H0', 'A0', 'R'] },
        { name: 'hospital', arms: ['A0', 'R'] },
      ],
    });
    const first: Revision = {
      sequence: 1,
      id: pair.id,
      evidenceScope,
      action: 'accept',
      actor: 'private reviewer',
      reason: 'private rationale',
      verified: true,
      at: '2026-12-22T09:00:00Z',
    };
    const events: Revision[] = [
      first,
      {
        ...first,
        sequence: 2,
        action: 'undo',
        supersedes: 1,
        verified: false,
        at: '2026-12-22T09:01:00Z',
      },
    ];
    expect(unresolved([first], pair)).toBe(false);
    expect(unresolved(events, pair)).toBe(true);
    const ordinary = prepareFile(data, events, 'json', true, false);
    const audited = prepareFile(data, events, 'json', true, true);
    expect(ordinary.serialize()).toBe(prepareFile(data, [], 'json', true, false).serialize());
    expect(audited.serialize()).not.toContain('private');
    expect(audited.decisions).toMatchObject([
      { audit_ref: 'R17-1', revision: 'H1.1', action: 'accept' },
      { audit_ref: 'R17-1', revision: 'H1.2', action: 'undo', supersedes: 'H1.1' },
    ]);
    expect(data.audit?.assertions.every((a) => a.review === fr.draft)).toBe(true);
  });
});
