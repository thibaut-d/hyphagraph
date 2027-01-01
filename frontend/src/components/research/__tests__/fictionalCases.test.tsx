import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DiscoveryGuide } from '../DiscoveryGuide';
import '../PracticeGuide';
import { fictionalCases } from '../fictionalCases';

function home(physician: boolean, lang: 'fr' | 'en' = 'fr') {
  render(
    <MemoryRouter initialEntries={['/?mode=' + (physician ? 'physician' : 'research')]}>
      <DiscoveryGuide
        physician={physician}
        lang={lang}
        renderQuestions={() => null}
        guidance={null}
      />
    </MemoryRouter>,
  );
}

describe('Fictional cases on the home page', () => {
  it.each([
    ['fr', 'S’exercer sur un cas fictif'],
    ['en', 'Practise on a fictional case'],
  ] as const)('links the four exercises for physicians in %s', (lang, name) => {
    home(true, lang);
    const links = within(screen.getByRole('navigation', { name })).getAllByRole('link');
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual(
      fictionalCases.map((item) => [item[lang], item.path]),
    );
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/?mode=physician&care=diagnosis',
      '/?mode=physician&care=treatment',
      '/?mode=physician&care=referral',
      '/?mode=physician&care=followup',
    ]);
  });

  it('keeps them out of the Researcher home', () => {
    home(false);
    expect(screen.queryByText('S’exercer sur un cas fictif')).toBeNull();
  });
});
