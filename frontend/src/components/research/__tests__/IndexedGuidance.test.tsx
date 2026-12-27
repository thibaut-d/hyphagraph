import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { getSource, getSourcesBatch } from '../../../api/sources';
import { listRelationsBySource } from '../../../api/relations';
import { NotificationProvider } from '../../../notifications/NotificationContext';
import { SourceDetailView } from '../../../views/SourceDetailView';
import type { SourceRead } from '../../../types/source';
import type { InferenceRead } from '../../../types/inference';
import { indexedStatements, passageLink, guidanceDocuments, searchable } from '../guidanceIndex';
import { IndexedGuidance } from '../IndexedGuidance';
import { guidanceReturn, physicianQuery } from '../guidanceNavigation';
import en from '../indexedGuidance.en.json';

vi.mock('../../../api/sources', () => ({ getSourcesBatch: vi.fn(), getSource: vi.fn() }));
vi.mock('../../../api/relations', () => ({ listRelationsBySource: vi.fn() }));
vi.mock('../../../auth/AuthContext', () => ({ useAuthContext: () => ({ user: null }) }));
const sid = '3fdb6ec1-6e6e-417c-8579-7653a5743e52';
const url = 'https://www.has-sante.fr/guide.pdf';
const source: SourceRead = {
  id: sid,
  title: 'Public guide',
  url,
  kind: 'guideline',
  origin: 'HAS',
  year: 2025,
  status: 'confirmed',
  created_at: '2026-01-01',
  source_metadata: {
    guidance_document: 'fm',
    guidance_type: 'guideline',
    jurisdiction: 'FR',
    guidance_scope: 'Adults',
  },
};
function fixture() {
  const participant = { entity_id: 'fm', entity_slug: 'fibromyalgia' };
  const rows = [17, 18, 19, 20, 21, 22].map((n) => ({
    id: '11111111-2222-3333-4444-6666666666' + n,
    source_id: sid,
    kind: 'other',
    status: 'confirmed',
    roles: [
      {
        ...participant,
        id: 'role-' + n,
        relation_revision_id: 'revision-' + n,
        role_type: 'condition',
      },
    ],
    scope: { ...source.source_metadata, guidance_key: 'fm/R.' + n, passage_url: url + '#page=11' },
    created_with_llm: 'Extraction model',
    evidence_context: {
      statement_kind: 'background',
      assertion_text: 'HAS 2025 · R.' + n + ' · p. 11 — Texte indexé ' + n,
    },
  }));
  const reading = {
    entity_id: 'fm',
    relations_by_kind: { other: rows },
    claim_inferences: [
      { claim_id: 'abc', participants: [participant], relation_ids: rows.map((r) => r.id) },
    ],
  } as unknown as InferenceRead;
  const claims = reading.claim_inferences!;
  return { reading, claims, slug: 'fibromyalgia' };
}
describe('Indexed public guidance', () => {
  beforeEach(() => vi.mocked(getSourcesBatch).mockResolvedValue({ [sid]: source }));
  it('never widens a filtered claim or includes another topic', () => {
    const p = fixture();
    const claim = p.claims[0];
    const allowed = claim.relation_ids[0];
    const narrow = { ...claim, relation_ids: [allowed, 'unknown'] };
    expect(indexedStatements({ ...p, claims: [narrow, narrow] }).map((i) => i.relation)).toEqual([
      allowed,
    ]);
    expect(indexedStatements({ ...p, claims: [{ ...claim, claim_id: 'foreign' }] })).toEqual([]);
    expect(indexedStatements({ ...p, slug: 'pain' })).toEqual([]);
    const { container } = render(<IndexedGuidance {...p} claims={[]} />);
    expect(container).toBeEmptyDOMElement();
    expect(getSourcesBatch).not.toHaveBeenCalled();
  });
  it('rejects drafts, unrelated evidence, missing wording and wrong sources', () => {
    const p = fixture();
    const rows = p.reading.relations_by_kind.other;
    rows[0].status = 'draft';
    rows[1].evidence_context!.statement_kind = 'finding';
    rows[2].scope = null;
    rows[3].evidence_context!.assertion_text = '';
    rows[4].created_with_llm = null;
    const items = indexedStatements(p);
    expect(items).toHaveLength(1);
    expect(guidanceDocuments(items, { [sid]: source })).toHaveLength(1);
    expect(guidanceDocuments(items, {})).toHaveLength(0);
    expect(guidanceDocuments(items, { [sid]: { ...source, status: 'draft' } })).toHaveLength(0);
    expect(
      guidanceDocuments(items, {
        [sid]: { ...source, source_metadata: { ...source.source_metadata, jurisdiction: 'US' } },
      }),
    ).toHaveLength(0);
  });
  it('accepts only safe URLs on the exact source document and checks page numbers', () => {
    const entry = indexedStatements(fixture())[0];
    expect(passageLink(entry, source)?.page).toBe('11');
    for (const bad of [
      'javascript:alert(1)',
      'http://www.has-sante.fr/guide.pdf',
      'https://bad@www.has-sante.fr/guide.pdf',
      'https://127.0.0.1/guide.pdf',
      'https://localhost/guide.pdf',
      'https://',
      'https://test.internal/',
      'https://example.org:8080/report',
    ]) {
      expect(
        passageLink({ ...entry, url: bad + '#page=11' }, { ...source, url: bad }),
      ).toBeUndefined();
    }
    for (const bad of [
      url,
      url + '#page=12',
      url + '#page=11&extra=1',
      url + '?file=other#page=11',
      'https://www.has-sante.fr/fake.pdf#page=11',
    ]) {
      expect(passageLink({ ...entry, url: bad }, source)).toBeUndefined();
    }
    expect(passageLink({ ...entry, url, statement: 'CDC · Scope — Advice' }, source)).toEqual({
      href: url,
      anchored: false,
      page: undefined,
    });
  });
  it('groups information and tools separately from recommendations', () => {
    const sample = indexedStatements(fixture())[0];
    for (const kind of ['patient_guidance', 'assessment_tool', 'safety_communication']) {
      const doc = {
        ...source,
        source_metadata: { ...source.source_metadata, guidance_type: kind },
      };
      expect(guidanceDocuments([{ ...sample, kind }], { [sid]: doc })[0].rows[0].kind).toBe(kind);
    }
  });
  it('lazily loads only visible documents and searches exact locators and accented words', async () => {
    const p = fixture();
    render(
      <MemoryRouter>
        <IndexedGuidance {...p} />
      </MemoryRouter>,
    );
    expect(getSourcesBatch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(en.title));
    fireEvent.click(await screen.findByText(source.title));
    expect(await screen.findByText('Texte indexé 17')).toBeVisible();
    expect(screen.queryByText('Texte indexé 22')).toBeNull();
    expect(getSourcesBatch).toHaveBeenCalledWith([sid]);
    fireEvent.click(screen.getByText(/Show more statements/));
    expect(screen.getByText('Texte indexé 22')).toBeVisible();
    expect(searchable('R.17')).toBe(searchable('r17'));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'indexe R17' } });
    expect(screen.getByText('Texte indexé 17')).toBeVisible();
    expect(screen.queryByText('Texte indexé 18')).toBeNull();
    const id = p.claims[0].relation_ids[0];
    expect(screen.getByText(en.internal)).toHaveAttribute(
      'href',
      '/sources/' + sid + '?relation=' + id + '#relation-' + id,
    );
    expect(screen.getByText(/Original document · page 11/)).toHaveAttribute(
      'href',
      url + '#page=11',
    );
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'unknown' } });
    expect(screen.getByRole('status')).toHaveTextContent(en.noMatch);
  });
  it('reports an unavailable batch and supports retry', async () => {
    vi.mocked(getSourcesBatch).mockRejectedValueOnce(new Error('offline'));
    render(
      <MemoryRouter>
        <IndexedGuidance {...fixture()} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText(en.title));
    expect(await screen.findByRole('alert')).toBeVisible();
    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByText(source.title)).toBeVisible();
  });
  it('returns an anonymous physician to the exact statement after loading the source', async () => {
    const p = fixture();
    const rows = p.reading.relations_by_kind.other;
    vi.mocked(getSource).mockResolvedValue(source);
    vi.mocked(listRelationsBySource).mockResolvedValue(rows);
    const query = new URLSearchParams({
      mode: 'physician',
      topic: p.slug,
      context: 'physical-activity',
      q: 'activité & fatigue',
      catalog: 'fibromyalgie & exercice',
      care: 'treatment',
      option: 'exercise',
      edition: '2026',
    });
    const scroll = vi.fn();
    const previous = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = scroll;
    try {
      render(
        <NotificationProvider>
          <MemoryRouter initialEntries={['/?' + query + '&extra=private']}>
            <Routes>
              <Route path="/" element={<IndexedGuidance {...p} />} />
              <Route path="/sources/:id" element={<SourceDetailView />} />
            </Routes>
          </MemoryRouter>
        </NotificationProvider>,
      );
      fireEvent.click(screen.getByText(en.title));
      fireEvent.click(await screen.findByText(source.title));
      fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'R22' } });
      const link = screen.getByText(en.internal);
      const id = rows[5].id;
      expect(link).toHaveAttribute(
        'href',
        '/sources/' + sid + '?relation=' + id + '#relation-' + id,
      );
      fireEvent.click(link);
      const back = await screen.findByRole('link', { name: en.back });
      expect(back).toHaveAttribute('href', '/?' + query);
      await waitFor(() =>
        expect(scroll.mock.instances[0]).toBe(document.getElementById('relation-' + id)),
      );
      fireEvent.click(back);
      expect(await screen.findByText('Texte indexé 22')).toBeVisible();
      expect(screen.getByRole('searchbox')).toHaveValue('R22');
      expect(screen.queryByText('Texte indexé 17')).toBeNull();
      const row = document.getElementById('guidance-' + id);
      await waitFor(() => expect(row).toHaveFocus());
      expect(scroll.mock.instances[scroll.mock.instances.length - 1]).toBe(row);
      expect(scroll).toHaveBeenLastCalledWith({ behavior: 'instant', block: 'center' });
    } finally {
      HTMLElement.prototype.scrollIntoView = previous;
    }
  });
  it('keeps only typed document filters in return state, never in the URL', () => {
    const rows = fixture().reading.relations_by_kind.other;
    const id = rows[0].id;
    const query = 'mode=physician&topic=fibromyalgia&q=fibro';
    const guidance = { query, source: sid, relation: id };
    const filters = { search: 'Acupuncture & douleur', kind: 'guideline' };
    const state = { guidance: { ...guidance, filters: { ...filters, privateData: 'excluded' } } };
    expect(guidanceReturn(state, source, rows, id)).toEqual({
      to: '/?' + query,
      state: { guidanceFocus: id, guidanceFilters: filters },
    });
    const malformed = { guidance: { ...guidance, filters: { search: ['unsafe'], kind: null } } };
    expect(guidanceReturn(malformed, source, rows, id)?.state.guidanceFilters).toBeUndefined();
  });

  it('ignores filters for another selection and a document type no longer available', async () => {
    const p = fixture();
    const id = p.claims[0].relation_ids[5];
    const filters = { search: 'R22', kind: 'removed' };
    const previous = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = vi.fn();
    try {
      const { unmount } = render(
        <MemoryRouter
          initialEntries={[
            { pathname: '/', state: { guidanceFocus: id, guidanceFilters: filters } },
          ]}
        >
          <IndexedGuidance {...p} />
        </MemoryRouter>,
      );
      expect(await screen.findByText('Texte indexé 22')).toBeVisible();
      expect(screen.getByRole('searchbox')).toHaveValue('R22');
      expect(screen.queryByRole('combobox')).toBeNull();
      unmount();
      render(
        <MemoryRouter
          initialEntries={[
            { pathname: '/', state: { guidanceFocus: 'missing', guidanceFilters: filters } },
          ]}
        >
          <IndexedGuidance {...p} />
        </MemoryRouter>,
      );
      fireEvent.click(screen.getByText(en.title));
      expect(await screen.findByRole('searchbox')).toHaveValue('');
    } finally {
      HTMLElement.prototype.scrollIntoView = previous;
    }
  });

  it('ignores a direct visit, a stale or draft selection, and untrusted return destinations', () => {
    const rows = fixture().reading.relations_by_kind.other;
    const id = rows[0].id;
    const query = 'mode=physician&topic=fibromyalgia';
    const guidance = { query, source: sid, relation: id };
    expect(physicianQuery('?topic=fibromyalgia&mode=research')).toBeUndefined();
    const publicCard = query + '&published=card&claim=first&relation=result';
    expect(physicianQuery('?' + publicCard + '&publication=private')).toBe(publicCard);
    const catalogue = query + '&catalog=activit%C3%A9+physique';
    expect(physicianQuery('?' + catalogue + '&review=other&filters=private')).toBe(catalogue);
    expect(physicianQuery('?' + query + '&review=other&prepare=&secret=token')).toBe(query);
    for (const state of [
      null,
      { reading: guidance },
      { guidance: { ...guidance, source: 'other' } },
      { guidance: { ...guidance, relation: rows[1].id } },
      { guidance: { ...guidance, query: 'https://other.invalid/?' + query } },
      { guidance: { ...guidance, query: query + '&prepare=private' } },
      { guidance: { ...guidance, query: 'mode=physician&topic=//other.invalid' } },
    ]) {
      expect(guidanceReturn(state, source, rows, id)).toBeUndefined();
    }
    expect(guidanceReturn({ guidance }, source, rows, null)).toBeUndefined();
    expect(guidanceReturn({ guidance }, source, [], id)).toBeUndefined();
    expect(guidanceReturn({ guidance }, { ...source, status: 'draft' }, rows, id)).toBeUndefined();
    rows[0].status = 'draft';
    expect(guidanceReturn({ guidance }, source, rows, id)).toBeUndefined();
  });
});
