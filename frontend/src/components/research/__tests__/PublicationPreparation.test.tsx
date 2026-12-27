import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { researchGraphs, type GraphSnapshot } from '../../../api/researchGraphs';
import { listSources } from '../../../api/sources';
import { bulkImportPubMed } from '../../../api/pubmed';
import { saveExtraction, uploadDocument } from '../../../api/extraction';
import { PublicationPreparation } from '../PublicationPreparation';

vi.mock('../../../api/sources', () => ({ listSources: vi.fn() }));
vi.mock('../../../api/pubmed', () => ({ bulkImportPubMed: vi.fn() }));
vi.mock('../../../api/extraction', () => ({ saveExtraction: vi.fn(), uploadDocument: vi.fn() }));
vi.mock('../../../api/researchGraphs', () => ({
  researchGraphs: {
    inspectPublication: vi.fn(),
    preparePublication: vi.fn(),
    extractPublication: vi.fn(),
  },
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'fr' } }),
}));

const plan = {
  title: 'Paper',
  fingerprint: 'abc',
  topics: [{ id: 'topic', label: 'exercise', count: 1 }],
  passages: 1,
  abstracts: 0,
  missing: 0,
  conflicts: 0,
};
function Path() {
  return <output>{useLocation().search}</output>;
}
function open(url = '/?prepare=&publication=paper') {
  render(
    <MemoryRouter initialEntries={[url]}>
      <PublicationPreparation />
      <Path />
    </MemoryRouter>,
  );
}
describe('Publication preparation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listSources).mockResolvedValue({ items: [], total: 0, limit: 10, offset: 0 });
    vi.mocked(researchGraphs.inspectPublication).mockResolvedValue(plan);
  });
  it('attaches the selected original before an explicit extraction and discloses truncation', async () => {
    vi.mocked(researchGraphs.inspectPublication)
      .mockResolvedValueOnce({ ...plan, can_attach: true, topics: [] })
      .mockResolvedValueOnce({
        ...plan,
        extract_revision: 'new-revision',
        extract_kind: 'pdf',
        topics: [],
      });
    vi.mocked(uploadDocument).mockResolvedValueOnce({
      source_id: 'paper',
      document_text_preview: 'Results',
      document_format: 'pdf',
      character_count: 50000,
      truncated: true,
      warnings: [],
    });
    vi.mocked(researchGraphs.extractPublication).mockResolvedValueOnce({
      preview: { source_id: 'paper', relation_count: 0 } as Awaited<
        ReturnType<typeof researchGraphs.extractPublication>
      >['preview'],
      omitted: 1,
    });
    open();
    const file = new File(['report'], 'study.pdf', { type: 'application/pdf' });
    fireEvent.change(await screen.findByLabelText('publicationDraft.chooseFile'), {
      target: { files: [file] },
    });
    expect(uploadDocument).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('publicationDraft.attach'));
    expect(await screen.findByText('publicationDraft.documentHint')).toBeVisible();
    expect(screen.getByText('publicationDraft.truncated')).toBeVisible();
    expect(uploadDocument).toHaveBeenCalledWith('paper', file);
    expect(researchGraphs.extractPublication).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('publicationDraft.extract'));
    expect(await screen.findByText('publicationDraft.unmatched')).toBeVisible();
    expect(researchGraphs.extractPublication).toHaveBeenCalledWith('paper', 'new-revision');
  });
  it('imports one PMID, reviews an exact quotation, then reloads the selection without generating automatically', async () => {
    vi.mocked(bulkImportPubMed).mockResolvedValue({
      total_requested: 1,
      sources_created: 1,
      failed_pmids: [],
      source_ids: ['paper'],
    });
    vi.mocked(researchGraphs.inspectPublication).mockResolvedValueOnce({
      ...plan,
      passages: 0,
      topics: [],
      extract_revision: 'edition',
    });
    const slugs = ['exercise', 'sleep', 'pain'];
    vi.mocked(researchGraphs.extractPublication).mockResolvedValue({
      omitted: 1,
      preview: {
        source_id: 'paper',
        entity_count: 3,
        relation_count: 2,
        entities: slugs.map((slug) => ({
          slug,
          category: 'other',
          confidence: 'high',
          text_span: slug,
          summary: slug,
        })),
        link_suggestions: slugs.map((slug) => ({
          extracted_slug: slug,
          matched_entity_id: slug,
          matched_entity_slug: slug,
          confidence: 1,
          match_type: 'exact',
        })),
        relations: [
          {
            relation_type: 'treats',
            text_span: 'Original wording',
            confidence: 'high',
            roles: [
              { role_type: 'agent', entity_slug: 'exercise' },
              { role_type: 'target', entity_slug: 'sleep' },
            ],
          },
          {
            relation_type: 'treats',
            text_span: 'Other wording',
            confidence: 'high',
            roles: [
              { role_type: 'agent', entity_slug: 'exercise' },
              { role_type: 'target', entity_slug: 'pain' },
            ],
          },
        ],
      },
    });
    vi.mocked(saveExtraction).mockResolvedValue({
      entities_linked: 2,
      entities_created: 0,
      relations_created: 1,
      created_entity_ids: [],
      created_relation_ids: ['link'],
      skipped_relations: [],
      warnings: [],
    });
    open('/?prepare=');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'PMID: 12345' } });
    expect(screen.queryByText('publicationDraft.empty')).toBeNull();
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
    expect(bulkImportPubMed).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByText('publicationDraft.import'));
    const extract = await screen.findByText('publicationDraft.extract');
    expect(bulkImportPubMed).toHaveBeenCalledWith({ pmids: ['12345'] });
    expect(researchGraphs.extractPublication).not.toHaveBeenCalled();
    fireEvent.click(extract);
    expect(await screen.findByText('care.warning')).toBeVisible();
    expect(researchGraphs.extractPublication).toHaveBeenCalledWith('paper', 'edition');
    expect(saveExtraction).not.toHaveBeenCalled();
    expect(screen.queryByText('extraction_preview.quick_save')).toBeNull();
    const boxes = screen.getAllByRole('checkbox');
    fireEvent.click(boxes[1]);
    fireEvent.click(boxes[0]);
    expect(screen.getByText('extraction_preview.save_to_graph')).toBeDisabled();
    fireEvent.click(boxes[0]);
    fireEvent.click(screen.getByText('extraction_preview.save_to_graph'));
    expect(await screen.findByText('preparation.generate')).toBeDisabled();
    expect(saveExtraction).toHaveBeenCalledWith(
      'paper',
      expect.objectContaining({
        expected_source_revision: 'edition',
        entity_links: { exercise: 'exercise', sleep: 'sleep' },
      }),
    );
    expect(researchGraphs.preparePublication).not.toHaveBeenCalled();
  });
  it('explains an existing import without opening or extracting the wrong source', async () => {
    vi.mocked(bulkImportPubMed).mockResolvedValue({
      total_requested: 1,
      sources_created: 0,
      failed_pmids: [],
      skipped_pmids: ['12345'],
      source_ids: [],
    });
    open('/?prepare=');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '12345' } });
    fireEvent.click(screen.getByText('publicationDraft.import'));
    expect(await screen.findByText('publicationDraft.duplicate')).toBeVisible();
    expect(researchGraphs.inspectPublication).not.toHaveBeenCalled();
  });
  it('prevents saving an empty extraction', async () => {
    vi.mocked(researchGraphs.inspectPublication).mockResolvedValueOnce({
      ...plan,
      passages: 0,
      topics: [],
      extract_revision: 'edition',
    });
    vi.mocked(researchGraphs.extractPublication).mockResolvedValue({
      omitted: 2,
      preview: {
        source_id: 'paper',
        entity_count: 0,
        relation_count: 0,
        entities: [],
        relations: [],
        link_suggestions: [],
      },
    });
    open();
    fireEvent.click(await screen.findByText('publicationDraft.extract'));
    expect(await screen.findByText('publicationDraft.unmatched')).toBeVisible();
    expect(screen.queryByText('extraction_preview.save_to_graph')).toBeNull();
    expect(saveExtraction).not.toHaveBeenCalled();
  });
  it('starts from a source search and submits one question bound to the preview', async () => {
    vi.mocked(listSources).mockResolvedValue({
      items: [
        {
          id: 'paper',
          title: 'Paper',
          status: 'confirmed',
          kind: 'study',
          created_at: '',
          url: 'https://example.org',
        },
      ],
      limit: 10,
      offset: 0,
      total: 1,
    });
    vi.mocked(researchGraphs.preparePublication).mockResolvedValue({
      graph_id: 'saved',
    } as GraphSnapshot);
    open('/?prepare=');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Paper' } });
    fireEvent.click(await screen.findByRole('option', { name: 'Paper' }));
    const action = await screen.findByText('preparation.generate');
    expect(action).toBeDisabled();
    expect(researchGraphs.preparePublication).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('practitionerCard.question'), {
      target: { value: ' Quel effet ? ' },
    });
    fireEvent.click(action);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('?prepare=saved'));
    expect(researchGraphs.preparePublication).toHaveBeenCalledWith('paper', {
      topic: 'topic',
      fingerprint: 'abc',
      language: 'fr',
      question: 'Quel effet ?',
    });
  });
  it.each(['conflict', 'none'])('holds generation for %s', async (issue) => {
    vi.mocked(researchGraphs.inspectPublication).mockResolvedValueOnce({
      ...plan,
      topics: [],
      conflicts: issue === 'conflict' ? 1 : 0,
    });
    open();
    expect(await screen.findByText('publicationDraft.' + issue)).toBeVisible();
    expect(screen.queryByText('preparation.generate')).toBeNull();
    expect(screen.getByRole('link', { name: 'Paper' })).toHaveAttribute('href', '/sources/paper');
  });
  it('retains the question and refreshes changed evidence before another explicit request', async () => {
    vi.mocked(researchGraphs.inspectPublication).mockResolvedValueOnce({
      ...plan,
      abstracts: 1,
      passages: 0,
    });
    vi.mocked(researchGraphs.preparePublication).mockRejectedValueOnce({ statusCode: 422 });
    open();
    expect(await screen.findByText('publicationDraft.abstract')).toBeVisible();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Sommeil ?' } });
    fireEvent.click(screen.getByText('preparation.generate'));
    expect(await screen.findByText('preparation.changed')).toBeVisible();
    expect(screen.getByRole('textbox')).toHaveValue('Sommeil ?');
    expect(researchGraphs.inspectPublication).toHaveBeenCalledTimes(2);
    expect(researchGraphs.preparePublication).toHaveBeenCalledTimes(1);
  });
});
