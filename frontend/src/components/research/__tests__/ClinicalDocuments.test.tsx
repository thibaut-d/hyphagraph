import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DiscoveryGuide } from '../DiscoveryGuide';
// DiscoveryGuide loads this page lazily. Load it here, outside the timed queries.
import '../ClinicalDocuments';
import { buildDocuments, selectDocuments } from '../documentIndex';
import practice from '../practiceReadings.json';
import consultations from '../consultationReadings.json';
import { commonArea, needs, tasksFor } from '../practiceNav';
import { areas } from '../discovery';
import { practiceSubject } from '../practiceSubjects';
const cards = [...consultations, ...practice.readings];
const { documents, invalid } = buildDocuments(cards);
const select = (filters: string) => selectDocuments(documents, new URLSearchParams(filters));

describe('Clinical document directory', () => {
  it('retains the original URL and every citation, including all the legacy clinical questions', () => {
    expect(invalid).toBe(0);
    const citations = documents.flatMap((d) => d.citations);
    expect(citations.map((c) => c.source.url).sort()).toEqual(
      cards.flatMap((c) => c.sources.map((s) => s.url)).sort(),
    );
    expect(new Set(citations.map((c) => c.card.id))).toEqual(new Set(cards.map((c) => c.id)));
    for (const c of consultations) expect(needs.some((n) => tasksFor(c).includes(n.id))).toBe(true);
    const has = select('refSite=has-sante.fr').flatMap((d) => d.citations);
    expect(has.length).toBe(
      cards
        .flatMap((c) => c.sources.map((s) => s.url))
        .filter((url) => /^https:\/\/(www\.)?has-sante\.fr\//.test(url)).length,
    );
  });
  it('rebuilds from new and revised cards, keeps anchors and rejects unsafe links', () => {
    const source = {
      title: 'Avis',
      url: 'https://example.org/ref#page=2',
      locator: 'p.2',
      edition: '2025',
    };
    const card = {
      ...consultations[0],
      sources: [source, { ...source, url: 'https://example.org/ref#page=6', locator: 'p.6' }],
    };
    const built = buildDocuments([...cards, card]);
    expect(
      built.documents[built.documents.length - 1]?.citations.map((c) => c.source.locator),
    ).toEqual(['p.2', 'p.6']);
    const revised = buildDocuments([
      {
        ...card,
        sources: [
          { ...source, edition: '2026', url: 'https://example.org/new' },
          { ...source, url: 'javascript:alert(1)' },
        ],
      },
    ]);
    expect(revised.invalid).toBe(1);
    expect(revised.documents.map((d) => d.url)).toEqual(['https://example.org/new']);
    expect(selectDocuments(revised.documents, new URLSearchParams('refYear=2025'))).toHaveLength(0);
  });
  it('files documents under the nine subjects and keeps links to the former theme', async () => {
    const cancer = practiceSubject('cancer')!;
    const ids = (area: string) =>
      new Set(select('refArea=' + area).flatMap((d) => d.citations.map((c) => c.card.id)));
    expect(ids('cancer')).toEqual(new Set(cancer.questions));
    expect(ids(commonArea)).toEqual(
      new Set(cards.filter((c) => c.area === commonArea).map((c) => c.id)),
    );
    const directory = (query: string) =>
      render(
        <MemoryRouter initialEntries={['/?mode=physician&goal=guidance&first=need' + query]}>
          <DiscoveryGuide physician lang="fr" renderQuestions={() => null} guidance={null} />
        </MemoryRouter>,
      );
      const current = directory('&refArea=cancer');
      expect(await screen.findByLabelText('Thème')).toHaveValue('cancer');
      expect(current.container).not.toHaveTextContent(areas[commonArea].fr);
      current.unmount();
      directory('&refArea=' + commonArea);
      expect(await screen.findByLabelText('Thème')).toHaveValue(commonArea);
  });
  it('combines filters on the same reference and separates opinions from recommendations', () => {
    for (const topic of ['fibromyalgia', 'endometriosis']) {
      const result = select('refKind=guide&refYear=2025&refSite=has-sante.fr&refArea=' + topic);
      expect(
        result.some((d) =>
          d.url.includes(topic === 'fibromyalgia' ? 'fibromyalgie' : 'endometriose'),
        ),
      ).toBe(true);
      expect(
        result.flatMap((d) => d.citations).every((c) => c.year === '2025' && c.card.area === topic),
      ).toBe(true);
    }
    expect(select('refSearch=Endotest&refKind=opinion').length).toBeGreaterThan(0);
    expect(select('refSearch=zzzzzzzzz')).toEqual([]);
  });
  it.each(['fr', 'en'] as const)(
    'opens the current guide from home and returns to a filtered reference in %s',
    async (lang) => {
      const { container } = render(
        <MemoryRouter initialEntries={['/?mode=physician']}>
          <DiscoveryGuide physician lang={lang} renderQuestions={() => null} guidance={null} />
        </MemoryRouter>,
      );
      expect(container.querySelector('a[href*="goal=consultation"]')).toBeNull();
      fireEvent.click(container.querySelector('a[href*="goal=guidance"]')!);
      const area = await screen.findByLabelText(
        lang === 'fr' ? 'Thème' : 'Topic',
        {},
        { timeout: 10000 },
      );
      act(() => {
        fireEvent.change(area, { target: { value: 'endometriosis' } });
        fireEvent.change(
          screen.getByLabelText(lang === 'fr' ? 'Type de document' : 'Document type'),
          { target: { value: 'guide' } },
        );
      });
      expect(area).toHaveValue('endometriosis');
      const doc = container.querySelector('a[href*="reco492"]')!.closest('article')!;
      fireEvent.click(doc.querySelector('button[aria-expanded]')!);
      const link = doc.querySelector('a[data-question="endometriosis-first-imaging"]')!;
      expect(link).toBeTruthy();
      fireEvent.click(link);
      fireEvent.click(
        await screen.findByText(
          lang === 'fr' ? '← Retour aux documents' : '← Back to documents',
          {},
          { timeout: 10000 },
        ),
      );
      expect(await screen.findByLabelText(lang === 'fr' ? 'Thème' : 'Topic')).toHaveValue(
        'endometriosis',
      );
      expect(
        container.querySelector('a[data-question="endometriosis-first-imaging"]'),
      ).toBeTruthy();
    },
  );
});
