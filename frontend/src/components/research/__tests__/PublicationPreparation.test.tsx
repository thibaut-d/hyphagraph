import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { researchGraphs, type GraphSnapshot } from '../../../api/researchGraphs';
import { listSources } from '../../../api/sources';
import { PublicationPreparation } from '../PublicationPreparation';

vi.mock('../../../api/sources', () => ({ listSources: vi.fn() }));
vi.mock('../../../api/researchGraphs', () => ({
  researchGraphs: { inspectPublication: vi.fn(), preparePublication: vi.fn() },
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
    vi.mocked(researchGraphs.inspectPublication).mockResolvedValue(plan);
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
