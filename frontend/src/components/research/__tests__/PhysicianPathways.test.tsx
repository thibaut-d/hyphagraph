import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ReadingModes } from '../Journeys';
import { PhysicianPathways } from '../PhysicianPathways';
import { listPhysicianExamples, type PhysicianExample } from '../../../api/physicianExamples';

vi.mock('../../../api/physicianExamples', () => ({ listPhysicianExamples: vi.fn() }));

const word = (en: string) => ({ en, fr: en });
const source = {
  locator: 'p. 6',
  edition: '2024-12',
  url: 'https://www.has-sante.fr/#page=6',
  document_sha256: 'abc',
};
const cards: PhysicianExample[] = (['diagnosis', 'treatment', 'referral', 'followup'] as const).map(
  (entry) => ({
    entry,
    origin: 'ai_draft',
    revision: 'abc',
    question: word(entry + '?'),
    context: word('Example'),
    branches: ['centre', 'hospital'].map((id) => ({
      id,
      label: word(id),
      answer: word('Answer for ' + id),
      score: null,
      sources: [source],
    })),
  }),
);

function Path() {
  const { search } = useLocation();
  return <div data-testid="path">{search}</div>;
}

function show(extra = '') {
  vi.mocked(listPhysicianExamples).mockResolvedValue(cards);
  render(
    <MemoryRouter initialEntries={['/?mode=physician&q=pain' + extra]}>
      <ReadingModes />
      <PhysicianPathways />
      <Path />
    </MemoryRouter>,
  );
}

describe('Physician examples', () => {
  it('links all four entries and keeps the selected answer, search and revision across modes', async () => {
    show();
    const nav = await screen.findByRole('navigation');
    expect(
      Array.from(nav.querySelectorAll('a')).map((a) => new URL(a.href).searchParams.get('care')),
    ).toEqual(['diagnosis', 'treatment', 'referral', 'followup']);
    fireEvent.click(screen.getByText('care.referral'));
    fireEvent.click(screen.getByText('hospital'));
    expect(screen.getByText('Answer for hospital')).toBeVisible();
    expect(screen.getByText(/care.source/)).toHaveAttribute('href', source.url);
    fireEvent.click(screen.getByRole('tab', { name: 'journeys.research' }));
    fireEvent.click(screen.getByRole('tab', { name: 'journeys.physician' }));
    const query = new URLSearchParams(screen.getByTestId('path').textContent!);
    expect(Object.fromEntries(query)).toEqual({
      mode: 'physician',
      q: 'pain',
      care: 'referral',
      edition: 'abc',
      option: 'hospital',
    });
  });

  it.each(['&care=referral&edition=old', '&care=referral&option=other', '&care=unknown'])(
    'refuses to substitute another answer for %s',
    async (extra) => {
      show(extra);
      expect(await screen.findByText('care.stale')).toBeVisible();
      expect(screen.queryByText(/Answer for/)).toBeNull();
      fireEvent.click(screen.getByText('care.referral'));
      expect(screen.getByText('Answer for centre')).toBeVisible();
    },
  );
});
