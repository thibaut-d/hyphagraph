import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import type { ClaimInference, InferenceRead } from '../../../types/inference';
import {
  listPhysicianExamples,
  listTopicCards,
  type PhysicianExample,
  type PublishedCard,
} from '../../../api/physicianExamples';
import { ReadingModes, Physician, EditorialLinks } from '../Journeys';
vi.mock('../../../api/physicianExamples', () => ({
  listPhysicianExamples: vi.fn(),
  listTopicCards: vi.fn().mockResolvedValue([]),
}));
const text = (en: string) => ({ fr: en, en });
const example: PhysicianExample = {
  entry: 'treatment',
  revision: 'current',
  origin: 'ai_draft',
  question: text('Choices'),
  context: text('Adults'),
  branches: [
    {
      id: 'walk',
      label: text('Walk'),
      score: null,
      answer: text('Sourced statement'),
      studies: {
        topic: 'exercise',
        context: 'sleep',
        question: text('Which studies?'),
        background_url: 'https://example.org/background',
      },
      sources: [
        {
          url: 'https://example.org/doc',
          edition: '2025',
          locator: 'p. 10',
          document_sha256: 'abc',
        },
      ],
    },
  ],
};
function topic(slug: string, extra: string) {
  vi.mocked(listPhysicianExamples).mockResolvedValue([example]);
  render(
    <MemoryRouter initialEntries={['/?mode=physician&topic=' + slug + extra]}>
      <Physician
        slug={slug}
        title="Other question"
        claims={[{ claim_id: 'c', relation_ids: ['included'] } as ClaimInference]}
        reading={{ entity_id: 'subject', relations_by_kind: {} } as InferenceRead}
      />
      <EditorialLinks />
    </MemoryRouter>,
  );
}
vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
function Location() {
  return <output>{useLocation().search}</output>;
}
describe('Research and clinical reading', () => {
  it('does not announce an absent exercise while listing a matching branch', async () => {
    topic('exercise', '');
    expect(await screen.findByRole('link', { name: 'Which studies?' })).toBeVisible();
    expect(screen.queryByText('journeys.unavailable')).toBeNull();
  });
  it('uses the question title only for the exact graph pair', async () => {
    topic('fibromyalgia', '&context=fibromyalgia-rapid-screening-tool');
    expect(await screen.findByRole('heading', { name: 'physicianNeeds.diagnosis' })).toBeVisible();
    expect(screen.queryByText('Sourced statement')).toBeNull();
  });
  it('keeps the query and exact topic when no physician reading is available', async () => {
    topic('chronic-migraine', '&q=migraine');
    expect(await screen.findByText('journeys.unavailable')).toBeVisible();
    expect(screen.getByText('physicianFind.graph')).toHaveAttribute(
      'href',
      '/?topic=chronic-migraine&q=migraine',
    );
    expect(screen.getByText('care.guide')).toHaveAttribute('href', '/about/physician');
    expect(screen.queryByText('Sourced statement')).toBeNull();
  });
  it('changes only the reading mode and preserves exact research context', () => {
    const path = '?topic=exercise&context=sleep&claim=x&relation=y&opposed=1';
    render(
      <MemoryRouter initialEntries={['/' + path]}>
        <ReadingModes />
        <Location />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText('journeys.physician'));
    expect(screen.getByRole('status').textContent).toEqual(path + '&mode=physician');
    fireEvent.click(screen.getByText('journeys.research'));
    expect(screen.getByRole('status').textContent).toEqual(path);
  });
  it('keeps the institutional statement confined to its exact question', async () => {
    topic('exercise', '&context=migraine');
    expect(await screen.findByText('journeys.unavailable')).toBeTruthy();
    expect(screen.getByRole('note')).toHaveTextContent('research.status');
    expect(screen.queryByText('Sourced statement')).toBeNull();
    expect(screen.getByText('journeys.prepare').getAttribute('href')).toBe('/?prepare=');
    expect(screen.getByText('journeys.review').getAttribute('href')).toBe('/?review=');
  });
  it.each([
    ['exercise', 'sleep'],
    ['sleep', 'exercise'],
  ])('reads the same sourced example for %s and %s', async (slug, context) => {
    topic(slug, '&context=' + context);
    expect(await screen.findByText('Sourced statement')).toBeVisible();
    expect(screen.getByRole('note')).toHaveTextContent('care.warning');
    expect(screen.getByText(/care.source/)).toHaveAttribute('href', 'https://example.org/doc');
  });
  it('links to a fresh revision without silently substituting it', async () => {
    topic('exercise', '&context=sleep&edition=old&q=walk');
    expect(await screen.findByText('care.stale')).toBeVisible();
    expect(screen.queryByText('Sourced statement')).toBeNull();
    expect(screen.getByText('Which studies?')).toHaveAttribute(
      'href',
      '/?mode=physician&topic=exercise&context=sleep&care=treatment&edition=current&option=walk&q=walk',
    );
  });
  it('keeps discovery filters on related questions and the research link', async () => {
    topic('exercise', '&area=pain&goal=treatment&catalog=&q=walk&resume=private');
    const related = await screen.findByRole('link', { name: 'Which studies?' });
    expect(related).toHaveAttribute(
      'href',
      '/?mode=physician&topic=exercise&context=sleep&care=treatment&edition=current&option=walk&area=pain&goal=treatment&catalog=&q=walk',
    );
    expect(screen.getByText('physicianFind.graph')).toHaveAttribute(
      'href',
      '/?topic=exercise&area=pain&goal=treatment&catalog=&q=walk',
    );
  });
  it('shows only cards whose topic and every selected relation match the context', async () => {
    const card = {
      id: 'public',
      topic: 'subject',
      question: 'Linked card',
      number: 1,
      entry: 'followup',
      evidence: [{ relation: 'included' }],
    };
    vi.mocked(listTopicCards).mockResolvedValueOnce([
      card,
      { ...card, question: 'Wrong subject', topic: 'another' },
      {
        ...card,
        question: 'Wrong context',
        evidence: [...card.evidence, { relation: 'unrelated' }],
      },
    ] as PublishedCard[]);
    topic('exercise', '&context=sleep');
    expect((await screen.findByText('Linked card')).closest('a')).toHaveAttribute(
      'href',
      '/?mode=physician&care=followup&published=public',
    );
    expect(listTopicCards).toHaveBeenCalledWith('subject');
    expect(screen.queryByText(/Wrong/)).toBeNull();
  });
});
