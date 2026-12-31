import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { researchGraphs, type Preparation } from '../../../api/researchGraphs';
import { GraphPreparation } from '../GraphPreparation';

vi.mock('../../../api/researchGraphs', () => ({ researchGraphs: { preparation: vi.fn() } }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'fr-FR' } }),
}));
const version = {
  graph_id: 'graph',
  number: 2,
  entity_id: 'topic',
  count: 1,
  name: 'Private',
  created_at: '2026-12-26',
  based_on: 1,
};
const base: Preparation = {
  issue: null,
  omitted: 1,
  proposal: null,
  question: null,
  run_id: null,
  model: null,
  created_at: null,
};
const question = 'Que retenir ?';
const call = vi.mocked(researchGraphs.preparation);
function Path() {
  return <output>{useLocation().search}</output>;
}
function open() {
  render(
    <MemoryRouter initialEntries={['/?prepare=graph']}>
      <GraphPreparation version={version} />
      <Path />
    </MemoryRouter>,
  );
}
describe('AI preparation in the saved graph', () => {
  beforeEach(() => call.mockReset());
  it('only generates on request, reveals the original citation and opens the same graph', async () => {
    call.mockResolvedValueOnce(base).mockResolvedValueOnce({
      ...base,
      run_id: 'id',
      model: 'test',
      question,
      proposal: {
        entry: 'treatment',
        card: { question, wording: 'Sentence', limits: 'Limit', scope: 'Scope' },
        citations: [
          {
            relation: 'row',
            revision: 'rev',
            source: 'article',
            source_revision: 'edition',
            wording: 'Sentence',
            quote: 'The exact quotation',
            excerpt: 'The exact quotation with a qualifier.',
            scope_note: 'Table heading provides context.',
            locator: 'Table 2',
            url: 'https://example.org/#table2',
          },
        ],
      },
    });
    open();
    const button = await screen.findByText('preparation.generate');
    expect(button).toBeDisabled();
    expect(call).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: question } });
    fireEvent.click(button);
    expect(await screen.findByText('Sentence')).toBeVisible();
    expect(call).toHaveBeenLastCalledWith(version, { language: 'fr', question });
    expect(screen.getByText('preparation.omitted')).toBeVisible();
    expect(screen.getByText('care.warning')).toBeVisible();
    fireEvent.click(screen.getByText(/Table 2/));
    expect(screen.getByRole('blockquote')).toHaveTextContent(
      'The exact quotation with a qualifier.',
    );
    expect(screen.getByText(/publicationDraft.quoted/)).toHaveTextContent('The exact quotation');
    expect(screen.getByText(/Table heading provides context/)).toHaveTextContent(
      'publicationDraft.scopeNote',
    );
    expect(screen.getByText('passage.open')).toHaveAttribute('href', 'https://example.org/#table2');
    fireEvent.click(screen.getByText('preparation.locate'));
    expect(screen.getByRole('status')).toHaveTextContent('workNode=topic&evidenceRevision=rev');
    fireEvent.click(screen.getByText('preparation.graph'));
    expect(screen.getByRole('status')).toHaveTextContent('?prepare=graph&workNode=topic');
  });
  it.each(['missing', 'conflict', 'size'] as const)(
    'explains why %s prevents generation',
    async (issue) => {
      call.mockResolvedValueOnce({ ...base, issue });
      open();
      expect(await screen.findByText('preparation.' + issue)).toBeVisible();
      expect(screen.queryByText('preparation.generate')).toBeNull();
    },
  );
  it.each(['pdf', 'txt', 'web', 'pmc'] as const)(
    'shows the original %s passage and keeps automatic matching private',
    async (kind) => {
      call.mockResolvedValueOnce({
        ...base,
        document_only: true,
        run_id: 'draft',
        question,
        proposal: {
          entry: 'diagnosis',
          card: { question, wording: 'Finding', scope: 'Scope', limits: 'Limit' },
          citations: [
            {
              origin: 'document',
              relation: 'row',
              revision: 'rev',
              source: 'source',
              source_revision: 'edition',
              wording: 'Finding',
              quote: 'the exact quote',
              locator: 'Location',
              url: '/sources/source#relation-row',
              document: {
                kind,
                sha256: 'f'.repeat(64),
                start: 6,
                end: 33,
                excerpt: 'Here is the\nexact quote.',
              },
            },
          ],
        },
      });
      render(
        <MemoryRouter>
          <GraphPreparation version={version} editorQuestion={question} onApply={vi.fn()} />
        </MemoryRouter>,
      );
      expect(await screen.findByText('publicationDraft.document')).toBeVisible();
      fireEvent.click(screen.getByText(/publicationDraft.original/));
      expect(screen.getByRole('blockquote').textContent).toBe('Here is the\nexact quote.');
      expect(screen.getByText(/SHA-256/)).toHaveTextContent('f'.repeat(64));
      expect(screen.getByText(/SHA-256/)).toHaveTextContent(
        kind === 'pmc' ? 'publicationDraft.indexed' : 'publicationDraft.stored',
      );
      expect(screen.queryByText('preparation.apply')).toBeNull();
    },
  );
  it('distinguishes an abstract-only suggestion and preserves the editing boundary', async () => {
    call.mockResolvedValueOnce({
      ...base,
      abstract_only: true,
      run_id: 'private-run',
      question,
      proposal: {
        entry: 'referral',
        card: { question, wording: 'Finding', scope: 'Scope', limits: 'Limit' },
        citations: [
          {
            origin: 'abstract',
            relation: 'row',
            revision: 'rev',
            source: 'article',
            source_revision: 'edition',
            wording: 'Finding',
            condition: 'Condition A',
            alternative: 'Option B',
            quote: 'An exact statement',
            excerpt: 'An exact statement in its full abstract sentence.',
            locator: 'PubMed 123',
            url: 'https://pubmed.ncbi.nlm.nih.gov/123/#abstract',
          },
        ],
      },
    });
    render(
      <MemoryRouter>
        <GraphPreparation version={version} editorQuestion={question} onApply={vi.fn()} />
      </MemoryRouter>,
    );
    expect(await screen.findByText('publicationDraft.abstract')).toBeVisible();
    expect(screen.getByText(/publicationDraft.viewAbstract/)).toBeVisible();
    fireEvent.click(screen.getByText(/publicationDraft.viewAbstract/));
    expect(screen.getByRole('blockquote')).toHaveTextContent('in its full abstract sentence');
    expect(screen.getByText(/Condition A/)).toBeVisible();
    expect(screen.getByText(/Option B/)).toBeVisible();
    expect(screen.queryByText('preparation.apply')).toBeNull();
  });

  it('retains the question when the provider fails', async () => {
    call.mockResolvedValueOnce(base).mockRejectedValueOnce({ statusCode: 503 });
    open();
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: question } });
    fireEvent.click(screen.getByText('preparation.generate'));
    await waitFor(() => expect(screen.getByText('preparation.unavailable')).toBeVisible());
    expect(screen.getByRole('textbox')).toHaveValue(question);
  });
});
