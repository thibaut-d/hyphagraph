import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getExplanation, type ExplanationRead } from '../../../api/explanations';
import type { ClaimInference } from '../../../types/inference';
import { MergedFinding } from '../MergedFinding';

vi.mock('../../../api/explanations', () => ({ getExplanation: vi.fn() }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('../../../utils/errorHandler', () => ({
  ErrorCode: { NOT_FOUND: 'missing' },
  parseError: (error: unknown) => error,
}));

const claim = { claim_id: 'current', relation_ids: ['other', 'saved'] } as ClaimInference;
const data = {
  entity_id: 'topic',
  claim,
  source_chain: [{ relation_id: 'other' }, { relation_id: 'saved' }],
} as ExplanationRead;

function Page({ matches }: { matches: ClaimInference[] }) {
  const { search, hash, state } = useLocation();
  if (new URLSearchParams(search).get('claim') !== 'old')
    return <output>{search + hash + state.origin}</output>;
  return <MergedFinding entity="topic" previous="old" relation="saved" matches={matches} />;
}
function visit(matches = [claim]) {
  const search = '?catalog=Authier&topic=alias&claim=old&relation=saved&view=question';
  render(
    <MemoryRouter
      initialEntries={[{ pathname: '/', search, hash: '#finding', state: { origin: 'list' } }]}
    >
      <Page matches={matches} />
    </MemoryRouter>,
  );
}
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
describe('Saved findings after an entity merge', () => {
  it('uses the confirmed mapping and preserves the exact second result and return context', async () => {
    vi.mocked(getExplanation).mockResolvedValue(data);
    visit();
    expect((await screen.findByRole('status')).textContent).toBe(
      '?catalog=Authier&topic=alias&claim=current&relation=saved&view=question#findinglist',
    );
    expect(getExplanation).toHaveBeenCalledWith('topic', 'old');
  });
  it.each([
    { entity_id: 'different' },
    { claim: { ...claim, claim_id: 'old' } },
    { claim: { ...claim, relation_ids: ['other'] } },
    { source_chain: [data.source_chain[0]] },
  ])('does not substitute an unrelated result %#', async (delta) => {
    vi.mocked(getExplanation).mockResolvedValue({ ...data, ...delta });
    visit();
    await screen.findByText('research.invalid');
  });
  it('respects the filtered reading', async () => {
    vi.mocked(getExplanation).mockResolvedValue(data);
    visit([{ ...claim, claim_id: 'another' }]);
    await screen.findByText('research.invalid');
  });
  it('keeps unresolved links unavailable', async () => {
    vi.mocked(getExplanation).mockRejectedValue({ code: 'missing' });
    visit();
    await screen.findByText('research.invalid');
  });
  it('reports a server failure instead of treating it as a missing result', async () => {
    vi.mocked(getExplanation).mockRejectedValue({ code: 'failed' });
    visit();
    await screen.findByText('research.problem');
    await screen.findByText('research.retry');
  });
});
