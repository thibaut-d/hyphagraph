import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { getExplanation, type ExplanationRead } from '../../../api/explanations';
import type { ClaimInference, InferenceRead } from '../../../types/inference';
import type { Finding } from '../comparison';
import { RelationGraph } from '../RelationGraph';
import { useLeadBranch } from '../useLeadBranch';

vi.mock('../../../api/explanations', () => ({ getExplanation: vi.fn() }));
vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({
    t: (key: string, opts?: { name?: string }) => (opts?.name ? key + ' ' + opts.name : key),
    i18n: { language: 'en' },
  }),
}));

function make(id: string, target: string): Finding {
  return {
    relation: {
      id,
      source_id: id,
      roles: ['shared', target].map((entity_id) => ({
        id: entity_id,
        entity_id,
        role_type: 'target',
      })),
    },
    source: {
      source_title: 'Paper ' + id,
      source_id: id,
      relation_id: id,
      statement_kind: 'finding',
      evidence_weight: 1,
    },
  } as Finding;
}
const a = make('a', 'pain'),
  b = make('b', 'sleep');
const claim = (id: string) =>
  ({
    claim_id: id,
    relation_ids: [id],
    participants: [],
    comparators: [],
  }) as unknown as ClaimInference;
const matches = [claim('a'), claim('b')];
const reading = {
  entity_id: 'shared',
  relations_by_kind: { effect: [a.relation, b.relation] },
} as InferenceRead;
function Viewer() {
  const { search } = useLocation();
  const lead = useLeadBranch(reading, matches, matches[0], {
    data: null,
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  return (
    <>
      <output>{search}</output>
      <RelationGraph
        lead={lead}
        reading={reading}
        current={a}
        claim={matches[0]}
        matches={matches}
        trail={{ query: search, sourceId: 'a', focusId: 'a', members: [] }}
      />
    </>
  );
}
function open(sourceId: string, extra = '') {
  vi.mocked(getExplanation).mockResolvedValueOnce({
    entity_id: 'shared',
    claim: matches[1],
    source_chain: [{ ...b.source, source_id: sourceId }],
  } as unknown as ExplanationRead);
  render(
    <MemoryRouter initialEntries={['/?topic=t&context=ctx&claim=a' + extra]}>
      <Viewer />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'research.expandNode shared' }));
}
describe('inspect an adjacent hyperrelation', () => {
  it('carries the discovery selection to another concept without a stale claim or private state', async () => {
    open('b', '&area=pain&goal=study&first=need&catalog=&q=neck&fromReview=secret');
    const link = await screen.findByRole('link', { name: 'research.allNode shared' });
    expect(link).toHaveAttribute(
      'href',
      '/?topic=shared&q=neck&area=pain&goal=study&first=need&catalog=',
    );
    expect(screen.getByRole('status')).not.toHaveTextContent('secret');
  });
  it('resolves both citations and makes refocusing reversible', async () => {
    open('b');
    expect(await screen.findByRole('link', { name: 'Paper b' })).toHaveAttribute(
      'href',
      '/sources/b',
    );
    expect(screen.getByRole('link', { name: 'Paper a' })).toHaveAttribute('href', '/sources/a');
    expect(screen.getByRole('status')).toHaveTextContent('claim=a&relation=a&via=shared&branch=b');
    fireEvent.click(screen.getByRole('button', { name: 'research.refocus' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      'topic=t&context=ctx&claim=b&relation=b&via=shared&branch=a',
    );
  });
  it('keeps the original source and refuses a stale neighbour explanation', async () => {
    open('different');
    expect(await screen.findByText('research.missing')).toBeInTheDocument();
    expect(screen.queryByText('Paper b')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'research.closeBranch' }));
    expect(screen.getByRole('status')).toHaveTextContent('topic=t&context=ctx&claim=a&relation=a');
    expect(screen.getByRole('status')).not.toHaveTextContent('branch');
  });
});
