import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DiscoveryGuide } from '../DiscoveryGuide';
import { ConsultationMatches } from '../ConsultationGuide';
import items from '../consultationReadings.json';

function show(path: string, lang: 'fr' | 'en' = 'fr') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <DiscoveryGuide
        physician={path.includes('mode=physician')}
        lang={lang}
        renderQuestions={() => null}
        guidance={null}
      />
    </MemoryRouter>,
  );
}

describe('Consultation documents', () => {
  it('exposes only full documents with scope, passage provenance and no invented review', () => {
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
    for (const item of items) {
      expect(item.status).toBe('document');
      expect(item.human_review).toBe(false);
      expect(item.sources.length).toBeGreaterThan(0);
      for (const source of item.sources) {
        expect(source.scope).toBeTruthy();
        expect(source.url).toMatch(/^https:\/\//);
        expect(source.relation_revision_id).toBeTruthy();
        expect(source.span_sha256).toMatch(/^[a-f0-9]{64}$/);
      }
      for (const lang of ['fr', 'en'] as const) {
        expect(item.limits[lang]).toBeTruthy();
        expect(item.question[lang]).toBeTruthy();
        expect(item.answer[lang]).toBeTruthy();
      }
    }
  });
  it.each(['fr', 'en'] as const)(
    'guides a physician from consultation to a document and back in %s',
    (lang) => {
      const card = items.find((item) => item.id === 'consultation-08')!;
      const { container } = show('/?mode=physician', lang);
      const click = (q: string) =>
        fireEvent.click(container.querySelector('a[href*="' + q + '"]')!);
      click('goal=consultation');
      click('facet=assessment');
      fireEvent.click(screen.getByText(card.question[lang]));
      expect(screen.getByText(card.answer[lang])).toBeVisible();
      expect(screen.getByText(card.limits[lang], {exact:false})).toBeVisible();
      const links = Array.from(container.querySelectorAll('a[target="_blank"]'), (l) =>
        l.getAttribute('href'),
      );
      expect(links).toEqual(card.sources.map((s) => s.url));
      click('facet=assessment');
      expect(screen.getByText(card.question[lang])).toBeVisible();
    },
  );
  it('keeps general topics separate from the study counter and hides unrelated documents', () => {
    const { container } = show('/?area=fibromyalgia&goal=consultation');
    expect(container.querySelectorAll('a[href*="facet=consultation-"]')).toHaveLength(
      items.filter((item) => item.area === 'fibromyalgia').length,
    );
    expect(container.querySelector('a[href*="facet=consultation-03"]')).toBeNull();
  });
  it('rejects a document outside the selected topic', () => {
    show('/?area=fibromyalgia&goal=consultation&facet=consultation-03');
    expect(screen.getByRole('status')).toBeVisible();
  });
  it('includes the institutional guidance in bilingual search', () => {
    render(
      <MemoryRouter>
        <ConsultationMatches lang="fr" physician={false} term="first" />
      </MemoryRouter>,
    );
    expect(
      screen
        .getByText(items.find((item) => item.id === 'consultation-08')!.question.fr)
        .closest('a'),
    ).toHaveAttribute('href', '/?goal=consultation&facet=consultation-08');
  });
});
