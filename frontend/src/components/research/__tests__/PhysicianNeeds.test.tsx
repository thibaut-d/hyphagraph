import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { PhysicianNeeds } from '../PhysicianNeeds';

vi.mock('react-i18next', async (importOriginal) => {
  const { physicianNeeds: fr } = await import('../../../i18n/fr.json');
  const { physicianNeeds: en } = await import('../../../i18n/en.json');
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({
      t: (key: string, { lng = 'fr' } = {}) =>
        key.startsWith('physicianNeeds.')
          ? (lng === 'fr' ? fr : en)[key.split('.')[1] as keyof typeof fr]
          : key,
    }),
  };
});

function show(query = '') {
  render(
    <MemoryRouter
      initialEntries={['/?mode=physician&care=followup&option=old&edition=old&published=old']}
    >
      <PhysicianNeeds query={query} />
    </MemoryRouter>,
  );
}

describe('Graph questions by clinical task', () => {
  it('links all four needs to real topic and context pairs without inheriting exercise state', () => {
    show();
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/?mode=physician&topic=fibromyalgia&context=fibromyalgia-rapid-screening-tool',
      '/?mode=physician&topic=fibromyalgia&context=physical-activity',
      '/?mode=physician&topic=chronic-pain&context=pain-management',
      '/?mode=physician&topic=fibromyalgia&context=patient-reported-outcomes',
    ]);
  });
  it.each([
    ['dépistage FiRST', 'diagnosis'],
    ['traiter la fibromyalgie', 'treatment'],
    ['activité physique', 'treatment'],
    ['orienter douleur chronique', 'referral'],
    ['chronic pain referral', 'referral'],
    ['suivi de la fibromyalgie', 'followup'],
    ['fibromyalgia follow-up', 'followup'],
  ])('keeps the query when opening %s', (query, entry) => {
    show(query);
    const link = screen.getByRole('link');
    expect(link).toHaveTextContent('care.' + entry);
    expect(new URL(link.getAttribute('href')!, 'https://example.org').searchParams.get('q')).toBe(
      query,
    );
  });
  it('does not present a different topic as the requested guidance', () => {
    show('orienter migraine');
    expect(screen.queryByRole('link')).toBeNull();
  });
});
