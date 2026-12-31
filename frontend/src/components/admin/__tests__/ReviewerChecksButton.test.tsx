import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReviewerChecksButton } from '../ReviewerChecksButton';
import { reviewerChecks, type ReviewerCheck } from '../../../api/reviewerChecks';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}));
vi.mock('../../../api/reviewerChecks', () => ({
  reviewerChecks: { list: vi.fn(), verify: vi.fn(), revoke: vi.fn() },
}));

const user = { id: 'reviewer', email: 'reviewer@example.org', is_verified: true, is_active: true };
const receipt: ReviewerCheck = {
  id: 'check',
  reviewer_id: user.id,
  reference: 'Record 318',
  topic_id: 'topic',
  draft_id: 'revision',
  created_at: '2026-01-01T10:00:00Z',
  verified_by: 'admin',
  expires_at: '2099-12-01T10:00:00Z',
  decision_id: null,
  revoked_by: null,
  revoked_at: null,
  revocation_reason: null,
};
const change = (key: string, value: string) =>
  fireEvent.change(screen.getByLabelText('qualification.' + key), { target: { value } });
function open(account = user) {
  render(<ReviewerChecksButton user={account} />);
  expect(reviewerChecks.list).not.toHaveBeenCalled();
  fireEvent.click(screen.getByTitle('qualification.title'));
}

describe('Documented reviewer verification', () => {
  beforeEach(() => vi.resetAllMocks());
  it('records an independent check explicitly, converts local time and reloads the history', async () => {
    vi.mocked(reviewerChecks.list).mockResolvedValueOnce([]).mockResolvedValueOnce([receipt]);
    vi.mocked(reviewerChecks.verify).mockResolvedValue(receipt);
    open();
    const save = await screen.findByText('qualification.verify');
    change('draft', 'revision');
    change('topic', 'topic');
    change('reference', ' Record 318 ');
    change('expiry', '2099-12-01T10:00');
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByLabelText('qualification.confirm'));
    expect(save).toBeEnabled();
    change('topic', 'topic2');
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByLabelText('qualification.confirm'));
    fireEvent.click(save);
    await screen.findByText('Record 318');
    expect(reviewerChecks.verify).toHaveBeenCalledWith(user.id, {
      draft_id: 'revision',
      topic_id: 'topic2',
      reference: 'Record 318',
      expires_at: new Date('2099-12-01T10:00').toISOString(),
    });
    expect(reviewerChecks.list).toHaveBeenCalledTimes(2);
  });
  it('requires a withdrawal reason even on an inactive account and keeps errors visible', async () => {
    vi.mocked(reviewerChecks.list).mockResolvedValue([receipt]);
    vi.mocked(reviewerChecks.revoke).mockRejectedValueOnce(new Error('conflict'));
    open({ ...user, is_active: false });
    fireEvent.click(await screen.findByText('qualification.revoke'));
    expect(screen.queryByText('qualification.verify')).toBeNull();
    const confirm = screen.getByText('qualification.confirmRevoke');
    change('reason', '  ');
    expect(confirm).toBeDisabled();
    change('reason', ' Changed scope ');
    fireEvent.click(confirm);
    await screen.findByText('qualification.error');
    expect(reviewerChecks.revoke).toHaveBeenCalledWith(user.id, receipt.id, 'Changed scope');
    expect(screen.queryByText('qualification.withdrawn')).toBeNull();
  });
  it('keeps verification disabled when the ledger cannot load', async () => {
    vi.mocked(reviewerChecks.list).mockRejectedValueOnce(new Error('denied')).mockResolvedValue([]);
    open();
    await screen.findByText('qualification.loadError');
    expect(screen.queryByText('qualification.verify')).toBeNull();
    fireEvent.click(screen.getByText('reviewGraph.refresh'));
    await waitFor(() => expect(screen.getByText('qualification.verify')).toBeDisabled());
  });
});
