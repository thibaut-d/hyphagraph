import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getExplanation, type ExplanationRead } from '../../../api/explanations';
import type { ClaimInference, InferenceRead } from '../../../types/inference';
import { ResearchEvidence } from '../ResearchEvidence';
import { useLeadBranch } from '../useLeadBranch';

vi.mock('../../../api/explanations', () => ({ getExplanation: vi.fn() }));

const claims = ['a', 'b', 'c'].map((key) => ({
  claim_id: 'claim-' + key,
  relation_ids: key === 'a' ? ['a', 'same'] : [key],
  participants: [],
  comparators: [],
})) as unknown as ClaimInference[];
const rows = ['a', 'same', 'b', 'c'].map((id) => ({
  id,
  source_id: 'paper-' + id,
  roles: [{ entity_id: 'shared', role_type: 'target' }],
}));
const reading = {
  entity_id: 'subject',
  claim_inferences: claims,
  relations_by_kind: { effect: rows },
} as unknown as InferenceRead;
const primary = {
  loading: false,
  error: null,
  data: { entity_id: 'primary' } as ExplanationRead,
  reload: vi.fn(),
};
const path = '/?topic=subject&claim=claim-a&relation=a&via=shared&branch=';
const fetchClaim = vi.mocked(getExplanation);
function Pair() {
  const [params, update] = useSearchParams();
  const { request } = useLeadBranch(reading, claims, claims[0], primary);
  return (
    <>
      <button onClick={() => update({ ...Object.fromEntries(params), branch: 'c' })}>change</button>
      <button onClick={request.reload}>retry</button>
      <output>
        {request.loading ? 'loading' : request.error ? 'error' : request.data?.entity_id}
      </output>
    </>
  );
}
function inspect(branch: string) {
  render(
    <MemoryRouter initialEntries={[path + branch]}>
      <Pair />
    </MemoryRouter>,
  );
}
function open(branch: string, matches = claims) {
  render(
    <MemoryRouter initialEntries={[path + branch]}>
      <ResearchEvidence slug="subject" reading={reading} claim={claims[0]} matches={matches} />
    </MemoryRouter>,
  );
}
function pending() {
  let resolve!: (data: ExplanationRead) => void;
  const promise = new Promise<ExplanationRead>((r) => {
    resolve = r;
  });
  return { promise, finish: (entity_id: string) => resolve({ entity_id } as ExplanationRead) };
}
beforeEach(() => fetchClaim.mockReset());
describe('Opening a lead', () => {
  it('starts both exact requests without waiting for the primary, and never shows the branch alone', async () => {
    const first = pending(),
      second = pending();
    fetchClaim.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    open('b');
    expect(fetchClaim.mock.calls).toEqual([
      ['subject', 'claim-a'],
      ['subject', 'claim-b'],
    ]);
    await act(async () => second.finish('secondary'));
    expect(screen.getByRole('progressbar')).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it.each(['same', 'missing', 'a', 'b&layer=sources', 'b&layer=compare'])(
    'avoids an extra request for %s',
    (branch) => {
      fetchClaim.mockReturnValueOnce(pending().promise);
      open(branch);
      expect(fetchClaim.mock.calls).toEqual([['subject', 'claim-a']]);
    },
  );
  it('never requests a claim outside the visible subset', () => {
    fetchClaim.mockReturnValueOnce(pending().promise);
    open('b', [claims[0]]);
    expect(fetchClaim.mock.calls).toEqual([['subject', 'claim-a']]);
  });
  it('uses the original explanation for another relation of the same claim', () => {
    inspect('same');
    expect(fetchClaim).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('primary');
  });
  it.each([false, true])(
    'ignores a late response after changing branch, including retry (%s)',
    async (retry) => {
      const slow = pending(),
        fast = pending();
      if (retry) fetchClaim.mockRejectedValueOnce(new Error('unavailable'));
      fetchClaim.mockReturnValueOnce(slow.promise).mockReturnValueOnce(fast.promise);
      inspect('b');
      if (retry) {
        await screen.findByText('error');
        fireEvent.click(screen.getByText('retry'));
      }
      expect(screen.getByRole('status')).toHaveTextContent('loading');
      fireEvent.click(screen.getByText('change'));
      expect(fetchClaim).toHaveBeenLastCalledWith('subject', 'claim-c');
      await act(async () => fast.finish('current'));
      await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('current'));
      await act(async () => slow.finish('old'));
      expect(screen.getByRole('status')).toHaveTextContent('current');
    },
  );
});
