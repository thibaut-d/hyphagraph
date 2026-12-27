import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { findingRequests, type FindingDraft } from '../../../api/findingRequests';
import { CorrectionDrafts } from '../CorrectionDrafts';
import { Reviews } from '../Reviews';

vi.mock('../../../auth/AuthContext', () => ({
  useAuthContext: () => ({ user: { id: 'a' }, loading: false }),
}));
vi.mock('../../../api/researchReviews', () => ({ researchReviews: { list: async () => [] } }));
vi.mock('../../../api/researchGraphs', () => ({ researchGraphs: { all: async () => [] } }));

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr-FR' } }),
}));
vi.mock('../../../api/findingRequests', () => ({
  findingRequests: {
    list: async () => [],
    drafts: vi.fn(),
    preview: vi.fn(),
    save: vi.fn(),
    submit: vi.fn(),
    archive: vi.fn(),
    history: vi.fn(),
  },
}));

const draft: FindingDraft = {
  id: 'version',
  draft_id: 'group',
  number: 1,
  created_at: '2026-12-27T09:00:00Z',
  reason: 'Check follow-up',
  proposal: 'Last visit',
  fingerprint: 'first',
  evidence: {
    entity_id: 'topic',
    pin: { claim: 'claim', relation: 'r', source: 's', revision: 'rev' },
    source_revision: 'sr',
    title: 'Review',
    original: 'Study statement',
    passage: null,
    context: { timeframe: '1 month' },
    focus: 'timeframe',
  },
};
function Destination() {
  return <output>{useLocation().search}</output>;
}
function openDraft() {
  render(
    <MemoryRouter>
      <CorrectionDrafts version={draft.id} />
      <Destination />
    </MemoryRouter>,
  );
}
describe('private correction draft', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(findingRequests.drafts).mockResolvedValue([draft]);
    vi.mocked(findingRequests.preview).mockResolvedValue(draft);
    vi.mocked(findingRequests.submit).mockResolvedValue({
      ...draft,
      id: 'submitted',
      received: false,
      author_id: 'a',
      reviewer_id: 'reviewer',
      response: null,
      answered_at: null,
    });
  });
  it('keeps unsent corrections and publication preparation in Prepare only', async () => {
    render(
      <MemoryRouter initialEntries={['/?prepare=']}>
        <Reviews id="" />
      </MemoryRouter>,
    );
    expect(await screen.findByText('draftCorrection.title')).toBeVisible();
    expect(screen.getByText('publicationDraft.start')).toBeVisible();
    expect(await screen.findByText('journeys.dossiers')).toBeVisible();
    expect(screen.getByRole('link', { name: /Check follow-up/ })).toHaveAttribute(
      'href',
      '/?prepare=&draft=version',
    );
    fireEvent.click(screen.getByRole('link', { name: 'journeys.review' }));
    expect(await screen.findByText('journeys.noReceived')).toBeVisible();
    expect(screen.queryByText('draftCorrection.title')).toBeNull();
    expect(screen.queryByText('publicationDraft.start')).toBeNull();
    expect(findingRequests.drafts).toHaveBeenCalledTimes(1);
    expect(findingRequests.submit).not.toHaveBeenCalled();
  });
  it('resumes a frozen field but sends only the saved version and selected reviewer', async () => {
    openDraft();
    const send = await screen.findByText('journeys.send');
    expect(send).toBeDisabled();
    expect(screen.getByText('1 month')).toBeVisible();
    expect(screen.getByDisplayValue('Last visit')).toBeVisible();
    fireEvent.change(screen.getByLabelText('reviewGraph.reviewer'), {
      target: { value: 'reviewer' },
    });
    fireEvent.click(send);
    await waitFor(() => expect(findingRequests.submit).toHaveBeenCalledWith('version', 'reviewer'));
    expect(await screen.findByText('?prepare=&request=submitted')).toBeInTheDocument();
    expect(findingRequests.save).not.toHaveBeenCalled();
  });
  it('requires an explicit save after editing and keeps the reviewer out of the draft', async () => {
    vi.mocked(findingRequests.save).mockResolvedValue({ ...draft, id: 'next' });
    openDraft();
    const field = await screen.findByDisplayValue('Last visit');
    fireEvent.change(screen.getByLabelText('reviewGraph.reviewer'), {
      target: { value: 'person' },
    });
    fireEvent.change(field, { target: { value: 'Different visits' } });
    expect(screen.getByText('journeys.send')).toBeDisabled();
    fireEvent.click(screen.getByText('draftCorrection.update'));
    await waitFor(() =>
      expect(findingRequests.save).toHaveBeenCalledWith({
        entity_id: 'topic',
        pin: draft.evidence.pin,
        focus: 'timeframe',
        reason: draft.reason,
        proposal: 'Different visits',
        fingerprint: 'first',
        previous_id: 'version',
      }),
    );
    expect(await screen.findByText('?prepare=&draft=next')).toBeInTheDocument();
    expect(findingRequests.submit).not.toHaveBeenCalled();
  });
  it('keeps stale wording readable and requires explicit confirmation to archive', async () => {
    vi.mocked(findingRequests.preview).mockResolvedValue({ ...draft, fingerprint: 'changed' });
    openDraft();
    expect(await screen.findByText('draftCorrection.changed')).toBeVisible();
    expect(screen.getByText(/Last visit/)).toBeVisible();
    expect(screen.queryByText('journeys.send')).toBeNull();
    fireEvent.click(screen.getByText('draftCorrection.archive'));
    expect(findingRequests.archive).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('draftCorrection.archive'));
    expect(await screen.findByText('?prepare=')).toBeInTheDocument();
    expect(findingRequests.archive).toHaveBeenCalledWith('version');
  });
});
