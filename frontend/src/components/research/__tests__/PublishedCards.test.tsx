import { fireEvent, render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { listPublishedCards, type PublishedCard } from '../../../api/physicianExamples';
import i18n from '../../../i18n';
import { PublishedCards } from '../PublishedCards';
import en from '../publishedCardHistory.en.json';
import fr from '../publishedCardHistory.fr.json';

vi.unmock('react-i18next');
vi.mock('../../../api/physicianExamples', () => ({ listPublishedCards: vi.fn() }));

const card: PublishedCard = {
  id: 'public',
  entry: 'diagnosis',
  number: 4,
  topic: 'topic',
  origin: 'author',
  published_at: '2026-12-27T09:30:00Z',
  validated_at: null,
  model: null,
  question: 'Current question',
  scope: 'Current scope',
  wording: 'Current text',
  limits: 'Current limits',
  omitted: 0,
  omitted_directions: [],
  evidence: [
    {
      relation: 'relation',
      revision: 'revision',
      source: 'source',
      source_revision: 'edition',
      direction: 'contradicts',
      passage: null,
    },
  ],
};

function show(record: PublishedCard, lng = 'fr', selected = card.id) {
  vi.mocked(listPublishedCards).mockResolvedValueOnce([record]);
  return render(
    <I18nextProvider i18n={i18n.cloneInstance({ lng })}>
      <MemoryRouter>
        <PublishedCards entry={record.entry} selected={selected} />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('Public card history', () => {
  it('distinguishes the first publication from the draft number and links the current relation', async () => {
    show({ ...card, previous_publications: [] });
    const summary = await screen.findByText(fr.title);
    expect(summary.tagName).toBe('SUMMARY');
    expect(screen.getByText(fr.only)).not.toBeVisible();
    fireEvent.click(summary);
    expect(screen.getByText(fr.only)).toBeVisible();
    expect(screen.getByText(fr.author)).toBeVisible();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Voir la source/ })).toHaveAttribute(
      'href',
      '/sources/source?relation=relation#relation-relation',
    );
    expect(screen.queryByText(fr.earlier)).toBeNull();
  });

  it.each([
    ['fr', fr],
    ['en', en],
  ] as const)(
    'attaches each change to the publication that introduced it in %s',
    async (lng, text) => {
      const previous = [
        { published_at: '2026-12-27T08:03:00Z', changes_in_next: ['scope', 'wording'] },
        { published_at: '2026-12-27T08:04:00Z', changes_in_next: [] },
      ] satisfies PublishedCard['previous_publications'];
      show({ ...card, previous_publications: previous }, lng);
      fireEvent.click(await screen.findByText(text.title));
      const steps = within(screen.getByRole('list')).getAllByRole('listitem');
      expect(steps.map((step) => step.querySelector('time')?.dateTime)).toEqual([
        previous[0].published_at,
        previous[1].published_at,
        card.published_at,
      ]);
      expect(steps[0]).not.toHaveTextContent(text.changed);
      expect(steps[1]).toHaveTextContent(text.changed);
      expect(steps[1]).toHaveTextContent(text.fields.scope + ', ' + text.fields.wording);
      expect(steps[2]).toHaveTextContent(text.current);
      expect(steps[2]).toHaveTextContent(text.unchanged);
      expect(screen.getAllByText(card.wording)).toHaveLength(1);
    },
  );

  it('keeps a direct path to the current guidance and reports missing history separately', async () => {
    const citation = {
      source: 'guidance',
      source_revision: 'edition',
      relation: 'relation',
      revision: 'revision',
      quote: 'Quoted result',
      wording: 'Published wording',
      locator: 'HAS · p. 12',
      url: 'https://example.org/document.pdf#page=12',
    };
    show({
      ...card,
      origin: 'ai',
      model: 'model',
      evidence: [],
      citations: [citation],
      topic: null,
    });
    fireEvent.click(await screen.findByText(fr.title));
    expect(screen.getByText(fr.ai)).toBeVisible();
    expect(screen.getByText(fr.unavailable)).toBeVisible();
    expect(screen.queryByText(fr.only)).toBeNull();
    expect(screen.getByRole('link', { name: citation.locator })).toHaveAttribute(
      'href',
      citation.url,
    );
  });

  it('never shows the history or current text for a withdrawn link', async () => {
    show({ ...card, previous_publications: [] }, 'fr', 'withdrawn');
    expect(await screen.findByRole('status')).toBeVisible();
    expect(screen.queryByText(fr.title)).toBeNull();
    expect(screen.queryByText(card.wording)).toBeNull();
  });
});
