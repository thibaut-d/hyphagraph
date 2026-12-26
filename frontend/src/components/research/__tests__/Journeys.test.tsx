import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import type { InferenceRead } from '../../../types/inference';
import { ReadingModes, Physician, EditorialLinks } from '../Journeys';
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
function Location() {
  return <output>{useLocation().search}</output>;
}
describe('Research and clinical reading', () => {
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
  it('keeps the institutional statement confined to its exact question', () => {
    render(
      <MemoryRouter initialEntries={['/?topic=acupuncture&context=migraine']}>
        <Physician
          slug="acupuncture"
          title="Other question"
          claims={[]}
          reading={{ relations_by_kind: {} } as InferenceRead}
        />
        <EditorialLinks />
      </MemoryRouter>,
    );
    expect(screen.queryByText('journeys.position')).toBeNull();
    expect(screen.getByText('journeys.unavailable')).toBeTruthy();
    expect(screen.getByText('journeys.prepare').getAttribute('href')).toBe('/?prepare=');
    expect(screen.getByText('journeys.review').getAttribute('href')).toBe('/?review=');
  });
});
