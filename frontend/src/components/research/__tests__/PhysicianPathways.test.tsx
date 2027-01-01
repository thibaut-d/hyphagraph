import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Link, MemoryRouter, useLocation, useSearchParams } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ReadingModes } from '../Journeys';
import { PhysicianPathways } from '../PhysicianPathways';
import {
  listPhysicianExamples,
  listPublishedCards,
  type PhysicianExample,
  type PublishedCard,
} from '../../../api/physicianExamples';

vi.mock('../../../api/physicianExamples', () => ({
  listPhysicianExamples: vi.fn(),
  listPublishedCards: vi.fn().mockResolvedValue([]),
}));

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

function show(extra = '', examples = cards) {
  vi.mocked(listPhysicianExamples).mockResolvedValue(examples);
  render(
    <MemoryRouter initialEntries={['/?mode=physician&q=pain' + extra]}>
      <ReadingModes />
      <PhysicianPathways />
      <Path />
    </MemoryRouter>,
  );
}

function Home() {
  const [params] = useSearchParams();
  return params.has('care') ? (
    <PhysicianPathways />
  ) : (
    <Link to="/?mode=physician&care=referral">Open a case</Link>
  );
}

describe('Arriving on a fictional case', () => {
  const visit = (path: string) => {
    vi.mocked(listPhysicianExamples).mockResolvedValue(cards);
    render(
      <MemoryRouter initialEntries={[path]}>
        <Home />
      </MemoryRouter>,
    );
  };

  it('starts from the top of the page when a link lower on the page opens it', async () => {
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    visit('/?mode=physician');
    fireEvent.click(screen.getByText('Open a case'));
    expect(await screen.findByRole('navigation', { name: 'care.navigation' })).toHaveFocus();
    expect(scroll).toHaveBeenCalledWith(0, 0);
    scroll.mockRestore();
  });

  it('leaves the position alone on a direct visit or a reload', async () => {
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    visit('/?mode=physician&care=referral');
    expect(await screen.findByRole('navigation', { name: 'care.navigation' })).not.toHaveFocus();
    expect(scroll).not.toHaveBeenCalled();
    scroll.mockRestore();
  });
});

describe('Physician examples', () => {
  const record: PublishedCard = {
    id: 'release',
    entry: 'treatment',
    number: 2,
    topic: 'exercise',
    origin: 'ai',
    published_at: '2026-01-01T10:00:00Z',
    validated_at: null,
    model: 'test',
    question: 'Which outcome?',
    scope: 'Adults',
    wording: 'Published version only',
    limits: 'One study',
    omitted: 1,
    omitted_directions: ['contradicts'],
    evidence: [
      {
        relation: 'rel',
        revision: 'version',
        source: 'paper',
        source_revision: 'edition',
        direction: 'contradicts',
        passage: null,
      },
    ],
  };
  it.each(cards.map((c) => c.entry))(
    'opens a published AI card under %s and links to the original evidence',
    async (entry) => {
      vi.mocked(listPublishedCards)
        .mockResolvedValueOnce([{ ...record, entry }])
        .mockResolvedValueOnce([{ ...record, entry }]);
      show('&care=' + entry);
      fireEvent.click(await screen.findByText(record.question));
      expect(await screen.findByText(record.wording)).toBeVisible();
      expect(screen.getAllByText('care.warning')).toHaveLength(1);
      expect(screen.queryByText('Answer for centre')).toBeNull();
      expect(screen.getByTestId('path')).toHaveTextContent('published=release');
      expect(screen.getByText('publication.inspect')).toHaveAttribute(
        'href',
        '/sources/paper?relation=rel#relation-rel',
      );
      expect(screen.getByText(/workGraph.unseen.contradicts/)).toBeVisible();
      await act(async () => {
        fireEvent.click(screen.getByText('care.diagnosis'));
      });
      expect(screen.getByTestId('path').textContent).not.toContain('published=');
    },
  );
  it.each([null, record.published_at])(
    'links HAS statements to the PDF and both revisions with confirmation %s',
    async (validated_at) => {
      vi.mocked(listPublishedCards).mockResolvedValueOnce([
        {
          ...record,
          topic: null,
          evidence: [],
          omitted: 0,
          omitted_directions: [],
          validated_at,
          citations: [
            {
              source: 'guide',
              relation: 'r',
              source_revision: 'edition-id',
              revision: 'relation-id',
              locator: 'HAS · R.25 · p. 13',
              url: 'https://example.org/doc.pdf#page=13',
              wording: 'Selected sentence',
              quote: 'Exact citation',
              condition: 'Only when applicable',
              document: {
                kind: 'has',
                sha256: 'a'.repeat(64),
                start: 10,
                end: 30,
                excerpt: 'Exact citation here.',
              },
            },
          ],
        },
      ]);
      show('&care=treatment&published=release');
      expect(await screen.findByText('Selected sentence')).toBeVisible();
      expect(screen.queryAllByText('care.warning')).toHaveLength(validated_at ? 0 : 1);
      expect(screen.queryByText('practitionerCard.graphLink')).toBeNull();
      fireEvent.click(screen.getByText(/publicationDraft.original/));
      expect(screen.getByText('Exact citation here.')).toBeVisible();
      expect(screen.getByText('passage.open')).toHaveAttribute(
        'href',
        'https://example.org/doc.pdf#page=13',
      );
      expect(screen.getByText(/edition-id/)).toHaveTextContent('relation-id');
    },
  );
  it('replaces the AI warning with the reviewer declaration for this version only', async () => {
    vi.mocked(listPublishedCards).mockResolvedValueOnce([
      { ...record, validated_at: record.published_at },
    ]);
    show('&care=treatment&published=release');
    expect(await screen.findByText('publication.validated')).toBeVisible();
    expect(screen.queryByText('care.warning')).toBeNull();
    expect(screen.getByText('publication.scope')).toBeVisible();
  });
  it('does not substitute an example or newer version for a stale publication', async () => {
    vi.mocked(listPublishedCards).mockResolvedValueOnce([record]);
    show('&care=treatment&published=withdrawn');
    expect(await screen.findByText('publication.unavailable')).toBeVisible();
    expect(screen.queryByText('Answer for centre')).toBeNull();
    expect(screen.queryByText(record.wording)).toBeNull();
  });
  it('links all four entries and keeps the selected answer, search and revision across modes', async () => {
    show();
    const nav = await screen.findByRole('navigation');
    expect(screen.getByText('care.guide')).toHaveAttribute('href', '/about/physician');
    expect(
      Array.from(nav.querySelectorAll('a')).map((a) => new URL(a.href).searchParams.get('care')),
    ).toEqual(['diagnosis', 'treatment', 'referral', 'followup']);
    await act(async () => {
      fireEvent.click(screen.getByText('care.referral'));
    });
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

  it.each(['treatment', 'followup'])(
    'compares sourced alternatives without changing the selected %s branch',
    async (entry) => {
      show('&care=' + entry + '&option=hospital');
      fireEvent.click(
        await screen.findByText(
          entry === 'treatment' ? 'care.compareOptions' : 'care.compareVisits',
        ),
      );
      expect(screen.getByText('Answer for centre')).toBeVisible();
      expect(screen.getByText('Answer for hospital')).toBeVisible();
      expect(screen.getAllByText(/care.source/)).toHaveLength(2);
      expect(screen.getByTestId('path')).toHaveTextContent('option=hospital');
    },
  );

  it('keeps the recorded field and updates the correction with the selected destination', async () => {
    show(
      '&care=referral',
      cards.map((card) =>
        card.entry !== 'referral'
          ? card
          : {
              ...card,
              replay: {
                model: 'example',
                output_sha256: 'abc',
                exclusivity_anchor_id: 'kw11:has.pdf:1',
                hold: 'missing_separate_evidence',
              },
            },
      ),
    );
    const summary = await screen.findByText('care.construction');
    fireEvent.click(summary);
    const history = within(summary.parentElement!);
    expect(history.getByText(/exclusivity_anchor_id = kw11:has.pdf:1/)).toBeVisible();
    expect(history.getByText('Answer for centre')).toBeVisible();
    fireEvent.click(screen.getByRole('link', { name: 'hospital' }));
    expect(history.queryByText('Answer for centre')).toBeNull();
    expect(history.getByText('Answer for hospital')).toBeVisible();
  });

  it.each(['&care=referral&edition=old', '&care=referral&option=other', '&care=unknown'])(
    'refuses to substitute another answer for %s',
    async (extra) => {
      show(extra);
      expect(await screen.findByText('care.stale')).toBeVisible();
      expect(screen.queryByText(/Answer for/)).toBeNull();
      await act(async () => {
        fireEvent.click(screen.getByText('care.referral'));
      });
      expect(screen.getByText('Answer for centre')).toBeVisible();
    },
  );
});
