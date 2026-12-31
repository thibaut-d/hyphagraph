import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { hasPublications, type GuidanceTask } from '../../../api/hasPublications';
import { GuidanceQueue } from '../GuidancePublication';

vi.mock('../../../api/hasPublications', () => ({
  hasPublications: { tasks: vi.fn(), update: vi.fn() },
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'fr' } }),
}));

const card: GuidanceTask = {
  id: 'published',
  entry: 'diagnosis',
  number: 1,
  role: 'reviewer',
  question: 'Which question?',
  status: 'ready',
  reviewer_id: 'peer',
  expires_at: null,
  correction: null,
  reference: null,
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(hasPublications.tasks).mockResolvedValue([]);
});
async function open(data: Partial<GuidanceTask> = {}) {
  const row = { ...card, ...data };
  vi.mocked(hasPublications.tasks).mockResolvedValueOnce([row]);
  render(
    <MemoryRouter>
      <GuidanceQueue preparing={row.role === 'author'} />
    </MemoryRouter>,
  );
  const link = await screen.findByText(card.question);
  expect(link).toHaveAttribute('href', '/?mode=physician&care=diagnosis&published=published');
  fireEvent.click(
    screen.getByText(
      row.role === 'author'
        ? 'hasPublish.manage'
        : row.role === 'admin'
          ? 'qualification.title'
          : 'hasPublish.reviewText',
    ),
  );
}
it('requires a personal check on the specified version before approval', async () => {
  await open();
  const approve = screen.getByText('practitionerCard.approve');
  expect(approve).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  await act(async () => {
    fireEvent.click(approve);
  });
  expect(hasPublications.update).toHaveBeenCalledWith('published', {
    action: 'approve',
    human_confirmed: true,
  });
  await waitFor(() => expect(hasPublications.tasks).toHaveBeenCalledTimes(2));
});
it('offers correction while the qualification is pending', async () => {
  await open({ status: 'pending' });
  expect(screen.queryByText('practitionerCard.approve')).toBeNull();
  fireEvent.change(screen.getByLabelText('hasPublish.correction'), {
    target: { value: 'Check source' },
  });
  await act(async () => {
    fireEvent.click(screen.getByText('hasPublish.reviseButton'));
  });
  expect(hasPublications.update).toHaveBeenCalledWith('published', {
    action: 'revise',
    reason: 'Check source',
  });
});
it('lets the author name a reviewer without validating the text', async () => {
  await open({ role: 'author', status: 'published', reviewer_id: null });
  expect(screen.queryByText('practitionerCard.approve')).toBeNull();
  fireEvent.change(screen.getByLabelText('reviewGraph.reviewer'), { target: { value: 'peer' } });
  await act(async () => {
    fireEvent.click(screen.getByText('practitionerCard.submit'));
  });
  expect(hasPublications.update).toHaveBeenCalledWith('published', {
    action: 'submit',
    reviewer_id: 'peer',
  });
});
it('keeps the administrative verification separate from personal validation', async () => {
  await open({ role: 'admin', status: 'pending' });
  expect(screen.queryByText('practitionerCard.approve')).toBeNull();
  const button = screen.getByText('qualification.verify');
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByLabelText('qualification.reference'), {
    target: { value: 'reference' },
  });
  fireEvent.change(screen.getByLabelText('qualification.expiry'), {
    target: { value: '2090-01-01T10:00' },
  });
  fireEvent.click(screen.getByRole('checkbox'));
  await act(async () => {
    fireEvent.click(button);
  });
  expect(hasPublications.update).toHaveBeenCalledWith('published', {
    action: 'verify',
    reviewer_id: 'peer',
    reference: 'reference',
    expires_at: new Date('2090-01-01T10:00').toISOString(),
  });
});
