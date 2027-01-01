import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { areas, discoveryPath, tagged } from '../discovery';
import { DiscoveryGuide } from '../DiscoveryGuide';
import PracticeGuide, { PracticeMatches } from '../PracticeGuide';
import { createNotebook, NotebookContext } from '../../notebook/notebook';
import { commonArea, exerciseId, needs, practicePath, studyPracticeLink } from '../practiceNav';
import { createHash } from 'node:crypto';
import { author, date, readings } from '../practiceReadings.json';
import { practiceRecord } from '../practiceRecord';
import archive from '../practiceArchive.json';
import clinicalOrder from '../clinicalOrder.json';
import consultations from '../consultationReadings.json';
import { studyTopics } from '../studyReading';
import { resultLinks } from 'virtual:study-catalogue';
const visibleText = (s: string) => s.replace(/\s+/gu, ' ');

function visit(path: string, lang: 'fr' | 'en' = 'fr') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <DiscoveryGuide
        physician
        lang={lang}
        renderQuestions={(entries) => (
          <details>
            <summary>Studies</summary>
            {entries.map((e) => (
              <span key={e.slug}>{e.slug}</span>
            ))}
          </details>
        )}
        guidance={null}
      />
    </MemoryRouter>,
  );
}

describe('Clinical reading dates', () => {
  const card = { id: 'example', revision: 'example' };

  it('keeps current passage favorites unchanged when comparing archived readings', () => {
    const store = createNotebook('archive-test');
    const id = 'chronic-pain-cannabis-spasticity-ms';
    const current = readings.find((c) => c.id === id)!;
    const old = archive.readings.find((c) => c.id === id)!;
    const { container, unmount } = render(
      <MemoryRouter initialEntries={[practicePath(current.area, id)]}>
        <NotebookContext.Provider value={store}>
          <PracticeGuide area={current.area} facet={id} lang="fr" renderQuestions={() => null} />
        </NotebookContext.Provider>
      </MemoryRouter>,
    );
    const article = container.querySelector('[data-practice]')!;
    const stars = article.querySelectorAll('button[aria-pressed]');
    expect(stars).toHaveLength(current.sources.length);
    const shared = current.sources.findIndex((source) =>
      old.sources.some((s) => source.url === s.url && source.locator.fr === s.locator.fr),
    );
    expect(shared).toBeGreaterThanOrEqual(0);
    fireEvent.click(stars[shared]);
    const [saved] = store.snapshot().entries;
    expect(saved).toMatchObject({ kind: 'passage', version: current.revision });
    fireEvent.click(article.querySelector('summary')!);
    fireEvent.click(article.querySelector('button[aria-expanded]')!);
    expect(store.snapshot().entries).toEqual([saved]);
    const previous = article.querySelector('[data-previous]')!;
    expect(Array.from(previous.querySelectorAll('a'), (link) => link.getAttribute('href'))).toEqual(
      old.sources.map((s) => s.url),
    );
    expect(previous.querySelector('[aria-pressed]')).toBeNull();
    unmount();
    expect(store.save(saved, undefined)).toBe(true);
  });

  it('keeps published summaries and their original fingerprints distinct from current ones', () => {
    expect(new Set(archive.readings.map((item) => item.id)).size).toBe(archive.readings.length);
    for (const item of archive.readings) {
      const current = readings.find((c) => c.id === item.id)!;
      const { revision, date: recorded, content } = practiceRecord(item, archive.date);
      expect(recorded <= practiceRecord(current, date).date).toBe(true);
      expect(current.revision).not.toBe(revision);
      const hash = createHash('sha256').update(JSON.stringify([recorded, archive.author, content]));
      expect(hash.digest('hex')).toBe(revision);
    }
  });

  it.each([
    ['fr', 'Seule la signature a été corrigée'],
    ['en', 'Only the signature was corrected'],
  ] as const)('shows who wrote a card and its first signature in %s', async (lang, notice) => {
    // The only one of the 33 cards whose wording is still the archived one.
    const id = 'chronic-pain-neuromodulation-deep-brain';
    const item = readings.find((card) => card.id === id)!;
    const old = archive.readings.find((card) => card.id === id)!;
    const { container } = visit(practicePath('chronic-pain', id), lang);
    await screen.findByText(item.answer[lang]);
    const history = container.querySelector('[data-practice] details')!;
    expect(history).toHaveTextContent('Claude · IA / AI');
    fireEvent.click(history.querySelector('button[aria-expanded]')!);
    const previous = history.querySelector('[data-previous]')!;
    expect(previous).toHaveTextContent(notice);
    expect(previous).toHaveTextContent(archive.author);
    expect(previous).toHaveTextContent(old.revision);
    expect(previous).toHaveTextContent(visibleText(old.answer[lang]));
  });

  it.each(['fr', 'en'] as const)('shows the date of the individual summary in %s', async (lang) => {
    for (const [id, expected] of [
      ['migraine-acute-treatment', '2026-12-28'],
      ['migraine-acute-plan', '2026-12-29'],
    ]) {
      const { container, unmount } = visit(practicePath('migraine', id), lang);
      const item = readings.find((entry) => entry.id === id)!;
      await screen.findByText(item.answer[lang]);
      const history = container.querySelector('[data-practice] details')!;
      fireEvent.click(history.querySelector('summary')!);
      expect(history.querySelector('time')).toHaveAttribute('datetime', expected);
      expect(history.querySelector('time')).toHaveTextContent(expected);
      expect(history.querySelector('code')).toHaveTextContent(item.revision);
      unmount();
    }
  });

  it('uses the original batch date only when there is no individual date', () => {
    const original = practiceRecord(card, '2026-12-28');
    const next = practiceRecord({ ...card, date: '2026-12-29' }, '2026-12-28');
    expect(original.date).toBe('2026-12-28');
    expect(next.date).toBe('2026-12-29');
    expect(next.content).toEqual({ id: card.id });
    expect(original.content).toEqual(next.content);
    expect(practiceRecord(card, '2024-02-29').date).toBe('2024-02-29');
  });

  it.each(['', '2026-02-29', '2026-04-31', '2026-13-01', '2026-12-28T23:00:00Z'])(
    'rejects invalid calendar date %s instead of using the batch date',
    (value) => {
      expect(() => practiceRecord({ ...card, date: value }, date)).toThrow(/reading date/);
      expect(() => practiceRecord(card, value)).toThrow(/reading date/);
    },
  );
});

describe('Clinical decisions', () => {
  it('links each reported outcome to exactly one reading and its recorded revision', () => {
    const seen = new Set<string>();
    for (const card of readings) {
      for (const item of card.results ?? []) {
        expect(seen.has(item.relationId)).toBe(false);
        seen.add(item.relationId);
        expect(resultLinks[item.relationId]).toEqual({
          sourceId: item.sourceId, revision: item.relationRevision, id: card.id, area: card.area,
        });
        for (const lang of ['fr', 'en'] as const) {
          for (const field of [item.product, item.comparison, item.outcome, item.interpretation])
            expect(field[lang].trim()).not.toBe('');
        }
      }
    }
    expect(seen.size).toBe(97);
    expect(seen).toEqual(new Set(Object.keys(resultLinks)));
  });
  it.each(['fr', 'en'] as const)('does not pool CBD and THC arms or cross indications in %s', (lang) => {
    const fr = lang === 'fr';
    const study = (term: string) => searchIds(term, lang).filter((id) =>
      readings.some((card) => card.id === id && card.results?.length));
    expect(study('dronabinol Parkinson')).toEqual([]);
    expect(study('nabilone Parkinson')).toEqual(['chronic-pain-nabilone-parkinson']);
    expect(study(fr ? 'CBD pur Dravet' : 'CBD alone Dravet'))
      .toEqual(['chronic-pain-cannabis-dravet-tolerability']);
    expect(study('THC CBD Dravet')).toEqual([]);
    expect(study(fr ? 'CBD seul autisme' : 'CBD alone autism')).toEqual([]);
    expect(study(fr ? 'CBD THC autisme' : 'CBD THC autism'))
      .toEqual(['chronic-pain-cannabis-autism-behaviour']);
    const dominant = 'chronic-pain-cannabis-older-adults-extracts';
    expect(study('CBD dominant')).toContain(dominant);
    expect(study(fr ? 'CBD seul' : 'CBD only')).not.toContain(dominant);
  });
  it.each(['fr', 'en'] as const)('shows both nabilone comparators and links to distinct results in %s', async (lang) => {
    const card = readings.find((c) => c.id === 'chronic-pain-nabilone-comparator')!;
    const { container } = visit(practicePath(card.area, card.id), lang);
    await screen.findByText(visibleText(card.answer[lang]));
    const details = container.querySelector<HTMLDetailsElement>('details[data-results]')!;
    expect(details.open).toBe(false);
    fireEvent.click(details.querySelector('summary')!);
    const rows = details.querySelectorAll('li');
    expect(rows).toHaveLength(2);
    rows.forEach((row, i) => {
      const item = card.results![i];
      expect(row).toHaveTextContent(item.comparison[lang]);
      expect(row).toHaveTextContent(item.interpretation[lang]);
      expect(row).toHaveTextContent(lang === 'fr' ? 'DMS' : 'SMD');
      expect(row.querySelector('a')).toHaveAttribute('href',
        `/sources/${item.sourceId}?relation=${item.relationId}#relation-${item.relationId}`);
    });
  });
  it('covers the ten study areas and the cross-cutting clinical decisions', () => {
    expect(new Set(readings.map((c) => c.area))).toEqual(
      new Set([...Object.keys(areas), commonArea]),
    );
    for (const c of readings) {
      expect(needs.map((n) => n.id)).toContain(c.need);
      const { revision, date: recorded, content } = practiceRecord(c, date);
      const fingerprint = createHash('sha256').update(JSON.stringify([recorded, author, content]));
      expect(revision, c.id).toBe(fingerprint.digest('hex'));
      for (const slug of c.studies) expect(tagged({ slug }).area).toBe(c.area);
      expect(c.sources.length).toBeGreaterThan(0);
      for (const id of c.related ?? []) {
        expect(id).not.toBe(c.id);
        expect(readings.some((entry) => entry.id === id)).toBe(true);
      }
      for (const lang of ['fr', 'en'] as const) {
        expect(c.question[lang]).toMatch(/\?$/);
        for (const text of [c.answer, c.action, c.caution])
          expect(text[lang].length).toBeGreaterThan(24);
        for (const s of c.sources) {
          expect(s.url).toMatch(/^https:\/\//);
          expect(s.edition).toBeTruthy();
          expect(s.locator[lang]).toBeTruthy();
        }
      }
    }
    for (const study of studyTopics())
      expect(studyPracticeLink(study.slug, 'fr').to).toContain('area=' + tagged(study).area);
  });
  it.each([...Object.keys(areas), commonArea])(
    'leads with practical questions on %s',
    async (area) => {
      const { container } = visit(
        area === commonArea ? practicePath(area, '') : discoveryPath(true, { area }),
      );
      const first = readings.find((c) => c.area === area)!;
      expect(await screen.findByText(visibleText(first.question.fr))).toBeVisible();
      expect(container.querySelector('a[href*="topic="]')).toBeNull();
      fireEvent.click(screen.getByText(visibleText(first.question.fr)));
      expect(await screen.findByText(first.answer.fr)).toBeVisible();
      expect(screen.getByText(first.caution.fr)).toBeVisible();
      expect(
        Array.from(container.querySelectorAll('article a'), (a) => a.getAttribute('href')),
      ).toEqual(first.sources.map((s) => s.url));
    },
  );
  it.each(['fr', 'en'] as const)(
    'leads from exercise to dose, tolerance, tension and individual types in %s',
    async (lang) => {
      const area = 'fibromyalgia';
      const { container } = visit(discoveryPath(true, { area, facet: exerciseId }), lang);
      const main = readings.find((c) => c.id === exerciseId)!;
      expect(await screen.findByText(visibleText(main.question[lang]))).toBeVisible();
      for (const part of ['level', 'intolerance', 'tension', 'strength', 'walking', 'water']) {
        const id = exerciseId + '-' + part;
        const link = screen.getByText(
          visibleText(readings.find((c) => c.id === id)!.question[lang]),
        );
        expect(link.closest('a')).toHaveAttribute('href', practicePath(area, id));
      }
      expect(screen.getByText('maximal-strength')).not.toBeVisible();
      const training = container.querySelector('a[href*="facet=fibromyalgia-exercise-strength"]')!;
      fireEvent.click(training);
      expect(screen.getByText('maximal-strength')).not.toBeVisible();
      fireEvent.click(screen.getByText('Studies'));
      expect(screen.getByText('maximal-strength')).toBeVisible();
    },
  );
  it.each(['fr', 'en'] as const)('keeps the original list across exercise links in %s', async (lang) => {
    const area = 'fibromyalgia';
    for (const first of ['need', undefined]) {
      const path = practicePath(area, first ? 'treat' : '');
      const { container, unmount } = visit(path, lang);
      const main = readings.find((c) => c.id === exerciseId)!;
      const row = await screen.findByText(visibleText(main.question[lang]));
      expect(row.closest('a')).toHaveAttribute('href', practicePath(area, exerciseId, first));
      fireEvent.click(row);
      await screen.findByText(main.answer[lang]);
      const level = readings.find((c) => c.id === exerciseId + '-level')!;
      const link = screen.getByText(visibleText(level.question[lang])).closest('a')!;
      expect(link).toHaveAttribute('href', practicePath(area, level.id, first));
      fireEvent.click(link);
      await screen.findByText(level.answer[lang]);
      expect(screen.getByText(lang === 'fr' ? 'Activité physique' : 'Physical activity').closest('a'))
        .toHaveAttribute('href', practicePath(area, exerciseId, first));
      const back = container.querySelector('[data-clinical-back]')!;
      expect(back).toHaveAttribute('href', path);
      fireEvent.click(back);
      expect(await screen.findByText(visibleText(main.question[lang]))).toBeVisible();
      unmount();
    }
  });
  it.each(['fr', 'en'] as const)('preserves entry and order across related questions in %s', async (lang) => {
    const source = readings.find((c) => c.id === 'fibromyalgia-cannabis-cbd')!;
    for (const first of ['need', undefined]) {
      const { container, unmount } = visit(practicePath(source.area, source.id, first), lang);
      await screen.findByText(source.answer[lang]);
      const links = Array.from(container.querySelectorAll('[data-practice] nav a'));
      expect(links.map((link) => link.getAttribute('href'))).toEqual(
        source.related!.map((id) => practicePath(readings.find((c) => c.id === id)!.area, id, first)),
      );
      const other = readings.find((c) => c.id === 'chronic-pain-cbd-epilepsy')!;
      fireEvent.click(links.find((link) => link.textContent === other.question[lang])!);
      await screen.findByText(other.answer[lang]);
      const back = screen.getByText(visibleText(source.question[lang])).closest('a')!;
      expect(back).toHaveAttribute('href', practicePath(source.area, source.id, first));
      fireEvent.click(back);
      expect(await screen.findByText(source.answer[lang])).toBeVisible();
      unmount();
    }
  });
  it.each(needs)('allows entry by $id and keeps the selected need', async (need) => {
    const { container } = visit(practicePath('', need.id));
    const first = readings.find((c) => c.need === need.id)!;
    await screen.findByText(need.fr);
    fireEvent.click(container.querySelector('a[href*="area=' + first.area + '"]')!);
    expect(await screen.findByText(visibleText(first.question.fr))).toBeVisible();
    fireEvent.click(screen.getByText(visibleText(first.question.fr)));
    expect(await screen.findByText(first.action.fr)).toBeVisible();
    expect(screen.getByText(need.fr).closest('a')).toHaveAttribute(
      'href',
      practicePath('', need.id),
    );
  });
  it.each([
    ['exercices doux', 'tension'],
    ['force maximale', 'strength'],
    ['fibromyalgie sévère', 'intolerance'],
  ])('finds a clinical decision for %s', (term, part) => {
    const { container } = render(
      <MemoryRouter>
        <PracticeMatches term={term} lang="fr" onChoose={() => {}} />
      </MemoryRouter>,
    );
    expect(
      container.querySelector('a[href*="facet=fibromyalgia-exercise-' + part + '"]'),
    ).toBeVisible();
  });
  it.each([
    ['fatigue alitement', 'fatigue-immobility-checks'],
    ['SDRC peur', 'regional-pain-distress'],
    ['migraine cataméniale', 'migraine-cycle-pattern'],
    ['migraine birth control', 'migraine-aura-contraception'],
    ['chronic pain polypharmacy', 'chronic-pain-medicines-check'],
    ['douleur pelvienne récidive', 'pelvic-return-of-pain'],
  ])('links the clinical search %s to the intended decision', (term, id) => {
    const { container } = render(
      <MemoryRouter>
        <PracticeMatches term={term} lang="fr" onChoose={() => {}} />
      </MemoryRouter>,
    );
    const card = readings.find((c) => c.id === id)!;
    expect(container.querySelector(`a[data-question="${id}"]`)).toHaveAttribute(
      'href',
      practicePath(card.area, id),
    );
  });
  it('opens both new decisions and earlier source records from the chronic pain list', async () => {
    // The home page now leads to subjects. Older links still open the full theme.
    const { container } = visit(practicePath(commonArea, ''));
    const first = await screen.findByText(
      visibleText(readings.find((c) => c.id === 'chronic-pain-care-plan')!.question.fr),
    );
    fireEvent.click(first);
    expect(await screen.findByText('Historique de cette fiche')).toBeVisible();
    fireEvent.click(screen.getByText(/Toutes les questions de consultation/));
    await screen.findByText('Douleur chronique et autres situations');
    fireEvent.click(container.querySelector('[data-question="consultation-12"]')!);
    expect(container.querySelector('[data-consultation="consultation-12"]')).toBeVisible();
    fireEvent.click(screen.getByText(/Retour aux questions/));
    expect(await screen.findByText('Douleur chronique et autres situations')).toBeVisible();
  });
  it.each([
    ['douleurs partout fatigue', 'douleurs diffuses'],
    ['mal de dos reprise travail', 'lombalgie travail'],
    ['courrier centre douleur', 'formulaire'],
  ])('offers a deliberate reformulation for %s', (term, alternative) => {
    const { container } = render(
      <MemoryRouter>
        <PracticeMatches term={term} lang="fr" onChoose={() => {}} />
      </MemoryRouter>,
    );
    expect(container.querySelector('[data-question]')).toBeNull();
    const href = screen.getByRole('link', { name: /Essayer/ }).getAttribute('href')!;
    expect(new URL(href, 'https://example.test').searchParams.get('q')).toBe(alternative);
    expect(searchIds(alternative, 'fr').length).toBeGreaterThan(0);
  });

  it.each([
    ['fibromialgie', 'fibromyalgie'],
    ['sciatiqe', 'sciatique'],
    ['fibromyalgie tramdol', 'fibromyalgie tramadol'],
  ])('suggests the closest spelling for %s', (term, corrected) => {
    render(
      <MemoryRouter>
        <PracticeMatches term={term} lang="fr" onChoose={() => {}} />
      </MemoryRouter>,
    );
    const href = screen.getByRole('link', { name: /Essayer/ }).getAttribute('href')!;
    expect(new URL(href, 'https://example.test').searchParams.get('q')).toBe(corrected);
    expect(searchIds(corrected, 'fr').length).toBeGreaterThan(0);
  });

  it('does not correct a search that already finds questions', () => {
    render(
      <MemoryRouter>
        <PracticeMatches term="sciatique" lang="fr" onChoose={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('link', { name: /Essayer/ })).toBeNull();
  });

  it.each(['mal de dos reprise travail enceinte', 'courrier centre douleur enfant',
    'douleurs partout sans fatigue'])('does not discard qualifiers for %s', (term) => {
    render(
      <MemoryRouter>
        <PracticeMatches term={term} lang="fr" onChoose={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('link', { name: /Essayer/ })).toBeNull();
  });

  it.each([
    ['widespread pain', 'fibromyalgia'],
    ['back pain work', 'back-pain-return-to-work'],
    ['pain clinic referral', 'consultation-06'],
  ])('the English suggestion %s leads to the relevant question', (term, expected) => {
    expect(searchIds(term, 'en').some((id) => id?.startsWith(expected))).toBe(true);
  });

  it('offers the local wording for a referral even if the request was in French', () => {
    render(
      <MemoryRouter>
        <PracticeMatches term="courrier centre douleur" lang="en" onChoose={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /Try/ })).toHaveAttribute(
      'href', '/?mode=physician&q=pain+clinic+referral',
    );
  });

  it('keeps the existing hit and offers the referral wording alongside it', () => {
    const { container } = render(
      <MemoryRouter>
        <PracticeMatches term="pain clinic referral letter" lang="en" onChoose={() => {}} />
      </MemoryRouter>,
    );
    expect(container.querySelector('[data-question="fibromyalgia-complex-care-support"]')).toBeVisible();
    expect(screen.getByRole('link', { name: /Try/ })).toHaveAttribute(
      'href', '/?mode=physician&q=pain+clinic+referral',
    );
    expect(screen.queryByText(/No clinical question/)).toBeNull();
  });

  function searchIds(term: string, lang: 'fr' | 'en', theme = '') {
    const { container, unmount } = render(
      <MemoryRouter initialEntries={['/?mode=physician&clinicalTheme=' + theme]}>
        <PracticeMatches term={term} lang={lang} onChoose={() => {}} />
      </MemoryRouter>,
    );
    const ids = Array.from(container.querySelectorAll('[data-question]'), (el) =>
      el.getAttribute('data-question'),
    );
    unmount();
    return ids;
  }
  it.each(['fr', 'en'] as const)('distinguishes tramadol withdrawal from stopping CBD or codeine in %s', (lang) => {
    const fr = lang === 'fr';
    const term = fr ? 'arrêt tramadol' : 'stopping tramadol';
    const withdrawal = 'chronic-pain-tramadol-withdrawal';
    const duration = 'chronic-pain-tramadol-duration';
    const fibro = fr
      ? ['fibromyalgia-tramadol-ongoing', 'fibromyalgia-tramadol-episode', 'fibromyalgia-pregnancy-treatment-review']
      : ['fibromyalgia-tramadol-episode'];
    expect(searchIds(term, lang)).toEqual([withdrawal, ...fibro, duration]);
    expect(searchIds(term, lang, 'fibromyalgia')).toEqual(fibro);
    expect(searchIds(term, lang, 'chronic-pain')).toEqual([withdrawal, duration]);
    expect(searchIds(term + ' cancer', lang)).toEqual([]);
    expect(searchIds(fr ? 'arrêter le tramadol' : 'stop tramadol', lang)).toEqual(
      fr ? [withdrawal] : [withdrawal, ...fibro, duration],
    );
    expect(searchIds(fr ? 'arrêter la codéine tramadol' : 'stop codeine tramadol', lang))
      .toEqual([...(fr ? [] : ['fibromyalgia-tramadol-episode']), 'chronic-pain-child-codeine-apnoea']);
    for (const interaction of ['CBD tramadol', fr ? 'arrêt CBD tramadol' : 'stop CBD tramadol']) {
      expect(searchIds(interaction, lang)).toEqual(['chronic-pain-cbd-interactions']);
    }
  });

  it.each(['fr', 'en'] as const)('distinguishes gabapentinoid misuse by medicine in %s', (lang) => {
    const fr = lang === 'fr';
    const term = fr ? 'mésusage gabapentinoïdes' : 'gabapentinoid misuse';
    const pregabalin = 'chronic-pain-pregabalin-misuse';
    const gabapentin = 'chronic-pain-gabapentin-misuse';
    for (const theme of ['', 'chronic-pain']) {
      expect(searchIds(term, lang, theme)).toEqual([pregabalin, gabapentin]);
      expect(searchIds(fr ? 'mésusage prégabaline' : 'pregabalin misuse', lang, theme)[0]).toBe(pregabalin);
      expect(searchIds(fr ? 'mésusage gabapentine' : 'gabapentin misuse', lang, theme)[0]).toBe(gabapentin);
    }
    expect(searchIds(term, lang, 'fibromyalgia')).toEqual([]);
    expect(searchIds(term, lang, 'migraine')).toEqual([]);
  });

  it.each(['fr', 'en'] as const)('links urine screening to the guidance and keeps retention specific in %s', (lang) => {
    const fr = lang === 'fr';
    const guidance = 'chronic-pain-buprenorphine-urine-test';
    const trial = 'chronic-pain-buprenorphine-retention';
    for (const theme of ['', 'chronic-pain']) {
      const match = (q: string) => searchIds(q, lang, theme);
      expect(match(fr ? 'dépistage urinaire opioïdes' : 'opioid urine screening')).toEqual([guidance, trial]);
      expect(match(fr ? 'dépistage urinaire maintien' : 'urine screening retention')).toEqual([trial]);
      expect(match(fr ? 'dépistage' : 'screening')).not.toContain(guidance);
      expect(match(fr ? 'dépistage opioïdes buprénorphine' : 'opioid screening buprenorphine')).toEqual([trial]);
      expect(match(fr ? 'soin douloureux MEOPA' : 'painful procedure MEOPA')).toEqual(['chronic-pain-meopa-b12']);
      expect(match(fr ? 'soin douloureux B12' : 'painful procedure B12')).toEqual(['chronic-pain-meopa-b12']);
      expect(match(fr ? 'dépistage urinaire méthadone' : 'urine screening methadone')[0]).toBe(guidance);
      expect(match(fr ? 'reprise méthadone' : 'methadone restart')[0]).toBe('chronic-pain-methadone-restart');
      expect(match('POMI')).toEqual(['chronic-pain-pomi-settings', 'consultation-opioids-misuse']);
    }
  });

  it.each(['fr', 'en'] as const)('separates screening, tapering and substitution in %s', (lang) => {
    const fr = lang === 'fr';
    for (const theme of ['', 'chronic-pain']) {
      for (const term of ['ORT', fr ? 'dépistage opioïdes' : 'opioid screening'])
        expect(searchIds(term, lang, theme)).toEqual(['consultation-opioids-misuse']);
      expect(searchIds(fr ? 'TUO' : 'OUD', lang, theme)).toEqual(['chronic-pain-opioid-use-assessment']);
      expect(searchIds(fr ? 'décroissance opioïdes' : 'opioid tapering', lang, theme)[0]).toBe('chronic-pain-opioids-taper');
      expect(searchIds(fr ? 'reprise méthadone' : 'methadone restart', lang, theme)[0]).toBe('chronic-pain-methadone-restart');
    }
    expect(searchIds(fr ? 'neurotoxicité chimio' : 'chemotherapy neurotoxicity', lang)[0]).toBe('chronic-pain-cancer-neuropathy-prevention');
    expect(searchIds(fr ? 'urgence suicidaire' : 'suicide emergency', lang)[0]).toBe('fibromyalgia-suicidal-thoughts');
    expect(searchIds(fr ? 'urgence suicidaire opioïde' : 'opioid suicide emergency', lang)).toEqual(['chronic-pain-opioid-suicide-risk']);
    const medical = fr ? 'cannabis médical' : 'medical cannabis';
    expect(searchIds(medical, lang).sort()).toEqual([
      'chronic-pain-cannabis-access',
      'chronic-pain-cannabis-epilepsy-quality',
      'chronic-pain-cannabis-insomnia-anxiety',
      'chronic-pain-cannabis-international',
      'chronic-pain-cannabis-label',
      'chronic-pain-cannabis-monitoring',
      'chronic-pain-cannabis-opioid-reduction',
      'chronic-pain-cannabis-women-cardiovascular',
      'chronic-pain-medical-cannabis',
      'fibromyalgia-cannabis-thc',
    ]);
    expect(searchIds(medical, lang, 'fibromyalgia')).toEqual(['fibromyalgia-cannabis-thc']);
    expect(searchIds('CBD', lang, 'fibromyalgia')).toEqual(['fibromyalgia-cannabis-cbd']);
    expect(searchIds('THC', lang, 'fibromyalgia')).toEqual(['fibromyalgia-cannabis-thc']);
    expect(searchIds('THC/CBD', lang, 'fibromyalgia')).toEqual(['fibromyalgia-cannabis-thc']);
    expect(searchIds('Epidyolex', lang)).toEqual(['chronic-pain-cbd-epilepsy']);
    expect(searchIds(fr ? 'CBD épilepsie' : 'CBD epilepsy', lang)[0]).toBe('chronic-pain-cbd-epilepsy');
    expect(searchIds('cannabis Canada', lang)).toEqual([
      'chronic-pain-cannabis-international',
      'chronic-pain-cannabis-label',
      'chronic-pain-cannabis-monitoring',
      'chronic-pain-cannabis-thc-safety',
    ]);
    expect(searchIds('cannabis Authier', lang)).toEqual(['chronic-pain-cannabis-access']);
    expect(searchIds(fr ? 'CBD non médical' : 'non-medical CBD', lang)).toEqual(['chronic-pain-cbd-interactions']);
    expect(searchIds('CBD', lang)).toContain('fibromyalgia-cannabis-cbd');
  });

  it.each(
    archive.readings.flatMap((old) => (['fr', 'en'] as const).map((lang) => [old.id, lang] as const)),
  )('opens current and archived versions of %s by exact former title in %s', async (id, lang) => {
    const old = archive.readings.find((c) => c.id === id)!;
    const current = readings.find((c) => c.id === old.id)!;
    for (const theme of ['', current.area])
      expect(searchIds(old.question[lang], lang, theme)[0]).toBe(current.id);
    const { container, unmount } = visit(practicePath(current.area, current.id), lang);
    await screen.findByText(visibleText(current.answer[lang]));
    const history = container.querySelector('[data-practice] details')!;
    fireEvent.click(history.querySelector('summary')!);
    const toggle = history.querySelector('button')!;
    expect(toggle).toHaveTextContent(practiceRecord(old, archive.date).date);
    expect(history.querySelector('[data-previous]')).toBeNull();
    fireEvent.click(toggle);
    const previous = history.querySelector('[data-previous]')!;
    expect(previous).toHaveTextContent(visibleText(old.answer[lang]));
    expect(previous).toHaveTextContent(old.revision);
    expect(history.querySelector('code')).toHaveTextContent(current.revision);
    expect(Array.from(previous.querySelectorAll('a'), (link) => link.getAttribute('href'))).toEqual(
      old.sources.map((s) => s.url),
    );
    fireEvent.click(toggle);
    expect(history.querySelector('[data-previous]')).toBeNull();
    unmount();
  });
  it.each(['fr', 'en'] as const)('keeps cannabis formulation and condition qualifiers in %s', (lang) => {
    const fr = lang === 'fr';
    const cbd = 'fibromyalgia-cannabis-cbd';
    const ms = 'chronic-pain-cannabis-spasticity-ms';
    const countries = 'chronic-pain-cannabis-international';
    const pregnancy = 'chronic-pain-cbd-pregnancy';
    const safety = 'chronic-pain-cannabis-thc-safety';
    for (const theme of ['', 'fibromyalgia', 'chronic-pain']) {
      const byFormulation = (forms: string[]) => Object.values(clinicalOrder).flat().filter((id) =>
        readings.some((c) => c.id === id && (!theme || c.area === theme) &&
          c.results?.some((x) => forms.includes(x.formulation))));
      const cbdOnly = [...(theme === 'fibromyalgia' ? [cbd] : theme ? [pregnancy] : [cbd, pregnancy]),
        ...byFormulation(['cbd'])];
      const thcOnly = [...(theme === 'fibromyalgia' ? [] : [safety]), ...byFormulation(['thc', 'dronabinol'])];
      for (const term of fr ? ['CBD sans THC', 'cannabis sans THC', 'CBD seul'] :
        ['CBD without THC', 'THC-free cannabis', 'CBD only', 'CBD alone'])
        expect(searchIds(term, lang, theme)).toEqual(cbdOnly);
      for (const term of fr ? ['THC sans CBD', 'THC seul'] : ['THC without CBD', 'THC only', 'THC alone'])
        expect(searchIds(term, lang, theme)).toEqual(thcOnly);
    }
    for (const theme of ['', 'chronic-pain']) {
      const condition = fr ? 'SEP' : 'MS';
      const spasticity = 'chronic-pain-dronabinol-spasticity';
      // Hansen reports the global comparison of all four arms, including CBD alone.
      const global = 'chronic-pain-cannabis-ms-cord-impression';
      expect(searchIds('THC ' + condition, lang, theme)).toEqual([ms, spasticity, global, countries]);
      expect(searchIds(condition + ' THC/CBD', lang, theme)).toEqual([ms, spasticity, global, countries]);
      expect(searchIds('CBD ' + condition, lang, theme)).toEqual([ms, global, countries]);
      expect(searchIds(fr ? 'CBD seul SEP' : 'CBD alone MS', lang, theme)).toEqual([global]);
      expect(searchIds(fr ? 'CBD sans THC SEP' : 'MS CBD without THC', lang, theme)).toEqual([global]);
      expect(searchIds('cannabis USA', lang, theme)).toEqual([countries]);
      expect(searchIds(fr ? 'THC douleur neuropathique' : 'THC neuropathic pain', lang, theme))
        .toEqual(['chronic-pain-medical-cannabis', safety, global]);
      expect(searchIds(fr ? 'cannabis spasticité' : 'cannabis spasticity', lang, theme))
        .toEqual([ms, spasticity, countries]);
      expect(searchIds(fr ? 'accès cannabis médical' : 'medical cannabis access', lang, theme)[0])
        .toBe(countries);
      expect(searchIds(fr ? 'CBD sans THC grossesse' : 'THC-free CBD pregnancy', lang, theme))
        .toEqual([pregnancy]);
      expect(searchIds(fr ? 'CBD allaitement' : 'CBD breastfeeding', lang, theme)).toEqual([pregnancy]);
    }
  });
  it.each(['fr', 'en'] as const)('directs product, safety and oncology questions in %s', (lang) => {
    const questions = [
      ['étiquette CBD', 'CBD oil label', 'chronic-pain-cannabis-label'],
      ['conduite CBD', 'driving after CBD', 'chronic-pain-cbd-driving'],
      ['CBD test salivaire', 'CBD saliva test', 'chronic-pain-cbd-driving'],
      ['CBD grossesse', 'CBD pregnancy', 'chronic-pain-cbd-pregnancy'],
      ['RECANN effets indésirables', 'RECANN adverse reactions', 'chronic-pain-cannabis-monitoring'],
      ['risques THC', 'THC side effects', 'chronic-pain-cannabis-thc-safety'],
      ['cannabis nausées chimiothérapie', 'cannabis chemotherapy nausea', 'chronic-pain-cannabis-cancer-nausea'],
      ['cannabis réduire opioïde', 'cannabis opioid reduction', 'chronic-pain-cannabis-opioid-reduction'],
      ['CBD tramadol', 'CBD tramadol', 'chronic-pain-cbd-interactions'],
      ['arrêt tramadol', 'stopping tramadol', 'chronic-pain-tramadol-withdrawal'],
    ];
    for (const theme of ['', 'chronic-pain'])
      for (const [fr, en, id] of questions)
        expect(searchIds(lang === 'fr' ? fr : en, lang, theme)[0]).toBe(id);
  });
  it.each(['fr', 'en'] as const)('separates CBD, THC, nerve pain and prescribing rules in %s', async (lang) => {
    const fibro = 'fibromyalgia-cannabis-cbd';
    const access = 'chronic-pain-cannabis-access';
    const nerve = 'chronic-pain-medical-cannabis';
    const { container } = visit(practicePath('fibromyalgia', fibro), lang);
    const open = async (id: string) => {
      const link = container.querySelector<HTMLAnchorElement>(`[data-practice] nav a[href*="facet=${id}"]`)!;
      fireEvent.click(link);
      const item = readings.find((entry) => entry.id === id)!;
      await screen.findByText(item.answer[lang]);
      return container.querySelector(`[data-practice="${id}"]`)!;
    };
    await screen.findByText(readings.find((entry) => entry.id === fibro)!.answer[lang]);
    const cbd = container.querySelector('[data-practice]')!;
    expect(cbd).toHaveTextContent(/200 .*0[,.]4 .*1[,.]1/);
    expect(cbd.querySelector('a[href*="40846590"]')).toBeVisible();
    expect(cbd.querySelector('a[href*="PMC13179683"]')).toBeNull();
    const epilepsy = await open('chronic-pain-cbd-epilepsy');
    expect(epilepsy).toHaveTextContent(/Epidyolex.*2 .*Dravet.*Lennox-Gastaut.*clobazam/);
    expect(epilepsy.querySelector('a[href*="ema.europa.eu"]')).toBeVisible();
    await open(fibro);
    const trial = await open('fibromyalgia-cannabis-thc');
    expect(trial).toHaveTextContent(/THC.*CBD.*7 .*10 .*30.*4 .*10/);
    expect(trial).toHaveTextContent(/50.*2 .*10/);
    expect(trial.querySelector('a[href*="40846590"]')).toBeNull();
    expect(trial.querySelector('a[href*="PMC13179683"]')).toBeVisible();
    const rules = await open(access);
    expect(rules.querySelectorAll('section ul')[0].children).toHaveLength(5);
    expect(rules).toHaveTextContent(/32.*749/);
    expect(rules).toHaveTextContent(/Authier.*Véran.*2027/);
    expect(rules).toHaveTextContent(/27 .*2024.*31 .*2024/);
    expect(rules).toHaveTextContent(/3[ ,]209.*400.*3[ ,]164.*81/);
    expect(rules.querySelector('a[href*="JORFARTI000048668775"]')).toBeVisible();
    expect(rules.querySelector('a[href*="senat.fr"]')).toBeVisible();
    const international = await open('chronic-pain-cannabis-international');
    expect(international).toHaveTextContent(/Espagne.*Marinol.*Angleterre.*Canada.*Suisse.*Allemagne|Spain.*Marinol.*England.*Canada.*Switzerland.*Germany/);
    const ms = await open('chronic-pain-cannabis-spasticity-ms');
    expect(ms).toHaveTextContent(/nabiximols.*216.*CANNAMS.*309/);
    const pain = await open(nerve);
    expect(pain).toHaveTextContent(/7 (?:personnes de plus sur|more people in) 100.*30\s*%.*50\s*%/);
    expect(pain).toHaveTextContent(/5 (?:personnes de plus sur|more people in) 100/);
    expect(pain.querySelector('a[href*="41548880"]')).toBeVisible();
    expect(pain).toHaveTextContent(/0[,.]54/);
    expect(await open(fibro)).toBeVisible();
  });

  it.each(['fr', 'en'] as const)('keeps negative scope separate from surgery and methadone in %s', (lang) => {
    const fr = lang === 'fr';
    for (const theme of ['', 'chronic-pain']) {
      for (const term of fr
        ? ['buprénorphine chirurgie', 'méthadone chirurgie', 'substitution chirurgie', 'chirurgie programmée']
        : ['buprenorphine surgery', 'methadone surgery', 'surgical substitution', 'buprenorphine surgical'])
        expect(searchIds(term, lang, theme)[0]).toBe('chronic-pain-substitution-surgery');
      expect(searchIds(fr ? 'méthadone hors chirurgie' : 'methadone non-surgical pain', lang, theme))
        .toEqual(['chronic-pain-substitution-acute']);
      expect(searchIds(fr ? 'hors méthadone' : 'excluding methadone', lang, theme))
        .toEqual(['chronic-pain-opioid-increase-review']);
      expect(searchIds(fr ? 'surdose méthadone' : 'methadone overdose', lang, theme))
        .toEqual(['chronic-pain-methadone-restart', 'chronic-pain-methadone-benzodiazepine']);
      expect(searchIds(fr ? 'échec diminution opioïde' : 'failed opioid taper', lang, theme)[0])
        .toBe('chronic-pain-opioid-taper-failure');
      expect(searchIds(fr ? 'renouvellement opioïde dépression' : 'opioid renewal depression', lang, theme)[0])
        .toBe('chronic-pain-opioid-suicide-risk');
      expect(searchIds(fr ? 'CBD malaise' : 'CBD fainting', lang, theme)[0])
        .toBe('chronic-pain-cbd-interactions');
    }
  });

  it.each(['MSO', 'TSO'])('finds substitution consultations for %s', (term) => {
    expect(searchIds(term, 'fr')).toEqual([
      'chronic-pain-substitution-chronic', 'chronic-pain-substitution-acute',
      'chronic-pain-methadone-restart', 'chronic-pain-substitution-surgery',
    ]);
  });

  it('distinguishes a new diabetic foot wound and a review of unchanged pain', () => {
    expect(searchIds('urgence neurologique', 'fr').slice(0, 2)).toEqual([
      'chronic-pain-neuropathy-urgent',
      'migraine-unusual-headache',
    ]);
    expect(searchIds('neurological emergency', 'en')[0]).toBe('chronic-pain-neuropathy-urgent');
    for (const theme of ['', 'chronic-pain']) {
      expect(searchIds('diabetic foot wound', 'en', theme)[0]).toBe('chronic-pain-diabetic-foot-wound');
      expect(searchIds('douleur intensité inchangée', 'fr', theme)[0]).toBe('chronic-pain-goal-review');
    }
    expect(searchIds('diabetic foot wound', 'en', 'migraine')).toEqual([]);
    expect(searchIds('douleur intensité inchangée', 'fr', 'migraine')).toEqual([]);
  });
  it('finds the relevant rehabilitation, coordination and activity decisions with familiar terms', () => {
    for (const theme of ['', 'fibromyalgia']) {
      expect(searchIds('fibromyalgie rééducation', 'fr', theme)).toEqual([
        'fibromyalgia-combined-rehabilitation-effects',
      ]);
      expect(searchIds('fibromyalgie prise en charge complexe', 'fr', theme)).toEqual([
        'fibromyalgia-complex-care-support',
      ]);
      expect(searchIds('fibromyalgia exercise depression', 'en', theme)).toEqual([
        'fibromyalgia-activity-depression',
      ]);
    }
  });

  it('distinguishes paediatric fibromyalgia from precautions for adults', () => {
    const child = 'fibromyalgia-child-school-referral';
    for (const theme of ['', 'fibromyalgia']) {
      for (const term of ['child', 'children', 'childhood', 'pediatric', 'paediatric']) {
        expect(searchIds('fibromyalgia ' + term, 'en', theme)).toEqual([child]);
      }
      for (const term of ['enfant', 'ado', 'adolescent', 'pédiatrique']) {
        expect(searchIds('fibromyalgie ' + term, 'fr', theme)).toEqual([child]);
      }
      expect(searchIds('fibromyalgia childbearing', 'en', theme)).toEqual([
        'fibromyalgia-gabapentinoid-choice',
      ]);
      expect(searchIds('fibromyalgie adulte', 'fr', theme)[0]).toBe('consultation-08');
      expect(searchIds('fibromyalgie ETP', 'fr', theme)).toEqual([
        'fibromyalgia-self-management-education',
        'fibromyalgia-education-setting',
      ]);
    }
  });
  it.each(['fr', 'en'] as const)('finds both brain stimulation methods in %s', (lang) => {
    const topic = lang === 'fr' ? 'fibromyalgie' : 'fibromyalgia';
    // Under the fibromyalgia theme the referral stays the only answer. Without a
    // theme the FA-10 neuromodulation decisions join it, reached by acronym.
    for (const term of ['rTMS', 'tDCS', topic + ' rtms', topic + ' tdcs']) {
      expect(searchIds(term, lang, 'fibromyalgia')).toEqual([
        'fibromyalgia-brain-stimulation-referral',
      ]);
    }
    expect(searchIds('rTMS', lang)).toEqual([
      'fibromyalgia-brain-stimulation-referral',
      'chronic-pain-neuromodulation-target',
      'chronic-pain-neuromodulation-course',
      'chronic-pain-neuropathic-rtms-when',
      'chronic-pain-neuromodulation-beyond-neuropathic',
    ]);
    expect(searchIds('tDCS', lang)).toEqual([
      'chronic-pain-neuromodulation-direct-current',
      'fibromyalgia-brain-stimulation-referral',
      'chronic-pain-neuromodulation-home-device',
    ]);
    expect(searchIds(topic + ' rtms', lang)).toEqual([
      'fibromyalgia-brain-stimulation-referral',
      'chronic-pain-neuromodulation-beyond-neuropathic',
    ]);
    expect(searchIds(topic + ' tdcs', lang)).toEqual([
      'fibromyalgia-brain-stimulation-referral',
      'chronic-pain-neuromodulation-home-device',
      'chronic-pain-neuromodulation-direct-current',
    ]);
  });
  it('distinguishes AINS from ainsi and preserves NSAID searches', () => {
    for (const theme of ['', 'fibromyalgia']) {
      expect(searchIds('fibromyalgie ainsi', 'fr', theme)).toContain(
        'fibromyalgia-pain-mechanisms',
      );
      for (const drug of ['AINS', 'NSAID', 'NSAIDs']) {
        for (const lang of ['fr', 'en'] as const) {
          const topic = lang === 'fr' ? 'fibromyalgie' : 'fibromyalgia';
          expect(searchIds(topic + ' ' + drug, lang, theme)).toEqual([
            'fibromyalgia-common-painkillers',
            'fibromyalgia-nsaid-safety',
          ]);
        }
      }
    }
    expect(searchIds('spondylarthrite AINS', 'fr')).toEqual(['arthritis-nsaid-review']);
  });
  it('keeps a diagnostic rule searchable separately from painful periods', () => {
    expect(searchIds('règle française', 'fr')).toContain('fibromyalgia-borderline-criteria');
    expect(searchIds('règles douloureuses', 'fr', 'fibromyalgia')).toEqual([]);
    expect(searchIds('period pain', 'en', 'fibromyalgia')).toEqual([]);
  });
  it('keeps first visits separate from a first prescription with later follow-up', () => {
    expect(searchIds('first visit', 'en')).toEqual([
      'fibromyalgia-first-visit',
      'back-pain-imaging',
      'back-pain-persistence-risk',
      'fibromyalgia-follow-up-interval',
      'chronic-pain-nerve-pain-early-advice',
    ]);
    for (const term of ['first prescription', 'follow-up visit']) {
      expect(searchIds(term, 'en', 'fibromyalgia')).toContain('fibromyalgia-short-term-hypnotics');
    }
  });
  it.each(['fr', 'en'] as const)('finds the low-dose naltrexone question in %s', (lang) => {
    const topic = lang === 'fr' ? 'fibromyalgie' : 'fibromyalgia';
    for (const theme of ['', 'fibromyalgia']) {
      for (const term of ['LDN', topic + ' ldn', topic + ' naltrexone', 'INNOVA']) {
        expect(searchIds(term, lang, theme)).toEqual(['fibromyalgia-oral-options-evidence']);
      }
    }
  });
  it.each(['fr', 'en'] as const)('keeps APA distinct from apaisement in %s', (lang) => {
    const topic = lang === 'fr' ? 'fibromyalgie' : 'fibromyalgia';
    for (const theme of ['', 'fibromyalgia']) {
      for (const term of ['APA', topic + ' apa']) {
        const general = term === 'APA' && !theme;
        expect(searchIds(term, lang, theme)).toEqual([
          ...(general ? ['chronic-pain-adapted-activity-entry'] : []),
          'fibromyalgia-adapted-activity-assessment',
          'fibromyalgia-adapted-activity-review',
          'fibromyalgia-adapted-activity-programme',
          ...(general ? ['chronic-pain-adapted-activity-review'] : []),
        ]);
      }
      expect(searchIds('apaisement', 'fr', theme)).toContain('fibromyalgia-relaxation-meditation');
      const touch = lang === 'fr' ? 'allodynie' : 'allodynia';
      expect(searchIds(topic + ' ' + touch, lang, theme)).toEqual([
        'fibromyalgia-pain-mechanisms',
        'fibromyalgia-manual-therapy',
      ]);
    }
  });
  it.each(['fr', 'en'] as const)('distinguishes screening and diagnosis in %s', (lang) => {
    const topic = lang === 'fr' ? 'fibromyalgie' : 'fibromyalgia';
    for (const theme of ['', 'fibromyalgia']) {
      for (const term of ['FiRST', topic + ' FiRST']) {
        expect(searchIds(term, lang, theme)).toEqual([
          'fibromyalgia-first-result',
          'consultation-08',
          'fibromyalgia-borderline-criteria',
        ]);
      }
      for (const term of ['ACR', lang === 'fr' ? 'critères ACR' : 'ACR criteria']) {
        expect(searchIds(term, lang, theme)).toEqual([
          'fibromyalgia-clinical-confirmation',
          'consultation-16',
        ]);
      }
      expect(searchIds(topic + ' tramadol', lang, theme)).toEqual([
        'fibromyalgia-tramadol-ongoing',
        'fibromyalgia-tramadol-episode',
        'fibromyalgia-pregnancy-treatment-review',
        'fibromyalgia-medicine-or-flare',
      ]);
      const urgent = lang === 'fr' ? 'idées suicidaires' : 'suicidal thoughts';
      expect(searchIds(topic + ' ' + urgent, lang, theme)).toEqual([
        'fibromyalgia-suicidal-thoughts',
        'fibromyalgia-depression-interview',
        'fibromyalgia-depression-care',
        'fibromyalgia-activity-depression',
      ]);
      expect(searchIds('fibromyalgia first visit', 'en', theme)).toEqual([
        'fibromyalgia-first-visit',
        'fibromyalgia-follow-up-interval',
      ]);
    }
  });
  it.each([
    ['fr', 'lumbago à répétition', 'back-pain-lumbar-recurrence'],
    ['en', 'recurrent low back pain', 'back-pain-lumbar-recurrence'],
    ['fr', 'manipulation lombaire', 'back-pain-lumbar-manual-therapy'],
    ['en', 'back brace', 'back-pain-lumbar-belt'],
    ['fr', 'centre expert', 'endometriosis-specialist-centre'],
    ['fr', 'kyste endométriosique', 'endometriosis-specialist-centre'],
    ['fr', 'endométriose prise de sang', 'endometriosis-ca125'],
    ['fr', 'endométriose marqueur sanguin', 'endometriosis-ca125'],
    ['en', 'endometriosis serum marker', 'endometriosis-ca125'],
    ['fr', 'endométriose médecine du travail', 'endometriosis-work-adjustments'],
    ['en', 'endometriosis occupational health', 'endometriosis-work-adjustments'],
    ['en', 'endometriosis workplace adjustments', 'endometriosis-work-adjustments'],
    ['fr', 'mâchoire alimentation', 'jaw-meals'],
    ['en', 'jaw eating', 'jaw-meals'],
    ['en', 'jaw physical therapy', 'jaw-physiotherapy'],
    ['fr', 'SDRC spontané', 'regional-pain-atypical-onset'],
    ['en', 'CRPS allodynia', 'regional-pain-touch'],
    ['fr', 'SII bilan normal', 'bowel-explain-diagnosis'],
    ['fr', 'dyschésie', 'bowel-evacuation-difficulty'],
    ['en', 'IBS incomplete evacuation', 'bowel-evacuation-difficulty'],
    ['fr', 'hétéroévaluation', 'chronic-pain-pain-behaviour'],
    ['en', 'housebound older person', 'chronic-pain-frailty-access'],
    ['fr', 'aidant répit', 'chronic-pain-carer-respite'],
    ['fr', 'aidant familial', 'chronic-pain-carer-respite'],
    ['en', 'caregiver burnout', 'chronic-pain-carer-respite'],
  ] as const)('finds the intended decision for %s %s', (lang, term, id) => {
    const area = readings.find((c) => c.id === id)!.area;
    for (const theme of ['', area]) expect(searchIds(term, lang, theme)[0]).toBe(id);
  });
  it.each(['malaise post effort', 'Malaises post-effort'])(
    'retrieves the two post-exertional decisions for %s',
    (term) => {
      for (const theme of ['', 'fatigue']) {
        expect(searchIds(term, 'fr', theme)).toEqual(['fatigue-recognition', 'fatigue-energy']);
      }
    },
  );
  it.each([
    'douleur pendant les rapports',
    'douleurs pendant les rapports',
    'douleur pendant le rapport',
  ])('keeps the readings about painful intercourse for %s', (term) => {
    expect(searchIds(term, 'fr')).toEqual([
      'pelvic-sexual-pain',
      'endometriosis-period-pain',
      'pelvic-vulvar-care',
    ]);
    expect(searchIds(term, 'fr', 'pelvic')).toEqual(['pelvic-sexual-pain', 'pelvic-vulvar-care']);
    expect(searchIds(term, 'fr', 'endometriosis')).toEqual(['endometriosis-period-pain']);
  });
  it.each([
    'douleur pendant les rapports personne âgée',
    'personne âgée douleurs pendant les rapports',
    'douleurs pendant le rapport personne âgée',
  ])('does not imply an age-specific reading for %s', (term) => {
    for (const theme of ['', 'pelvic', 'endometriosis', 'chronic-pain'])
      expect(searchIds(term, 'fr', theme)).toEqual([]);
  });
  it.each([
    'period pain urinary',
    'urinary period pains',
    'period pains urinary',
    'painful periods urinary',
    'painful periods urinary symptoms',
    'menstrual pain urinary',
  ])('requires urinary content for %s', (term) => {
    for (const theme of ['', 'endometriosis'])
      expect(searchIds(term, 'en', theme)).toEqual(['endometriosis-period-pain']);
    expect(searchIds(term, 'en', 'pelvic')).toEqual([]);
  });
  const newborn = 'chronic-pain-child-newborn-scale';
  const childCare = [
    'chronic-pain-child-procedure-preparation',
    'chronic-pain-child-procedure-scale',
  ];
  it.each([
    'douleur pendant un soin',
    'douleur pendant le soin',
    'douleurs pendant les soins',
    'douleur pendant des soins',
    'douleurs lors des soins',
    'douleur lors d’un soin',
  ])('requires pain during care in context for %s', (term) => {
    for (const theme of ['', 'chronic-pain'])
      expect(searchIds(term, 'fr', theme)).toEqual([
        'chronic-pain-procedural-pain',
        ...childCare,
        newborn,
        'chronic-pain-pain-behaviour',
      ]);
    for (const theme of ['fibromyalgia', 'pelvic']) expect(searchIds(term, 'fr', theme)).toEqual([]);
  });

  it.each([
    'soin douloureux répété',
    'soins douloureux répétés',
    'douleur pendant un soin répété',
    'douleurs pendant les soins répétés',
  ])('distinguishes repeated care from instructions to repeat an assessment for %s', (term) => {
    for (const theme of ['', 'chronic-pain'])
      expect(searchIds(term, 'fr', theme)).toEqual(['chronic-pain-procedural-pain']);
    expect(searchIds(term, 'fr', 'regional-pain')).toEqual([]);
  });

  it('distinguishes painful care from a painful condition or a primary care setting', () => {
    const adult = 'chronic-pain-procedural-pain';
    const older = 'chronic-pain-pain-behaviour';
    for (const theme of ['', 'chronic-pain']) {
      for (const term of ['soin douloureux', 'soins douloureux', 'geste douloureux', 'gestes douloureux'])
        expect(searchIds(term, 'fr', theme)).toEqual([adult, ...childCare, newborn]);
      for (const term of ['painful care', 'painful procedure', 'painful procedures'])
        expect(searchIds(term, 'en', theme)).toEqual([adult, ...childCare, newborn]);
      expect(searchIds('soin douloureux adulte', 'fr', theme)).toEqual([adult]);
      expect(searchIds('painful procedure adult', 'en', theme)).toEqual([adult]);
      expect(searchIds('nouveau-né soin douloureux', 'fr', theme)).toEqual([newborn]);
      expect(searchIds('newborn painful care', 'en', theme)).toEqual([newborn]);
      expect(searchIds('soins douloureux enfants', 'fr', theme)).toEqual(childCare);
      expect(searchIds('painful procedures children', 'en', theme)).toEqual(childCare);
      expect(searchIds('soin douloureux personne âgée', 'fr', theme)).toEqual([older]);
      expect(searchIds('soins douloureux comportement', 'fr', theme)).toEqual([older]);
      expect(searchIds('painful care older person', 'en', theme)).toEqual([older]);
      expect(searchIds('gestes douloureux personne âgée', 'fr', theme)).toEqual([older]);
      expect(searchIds('painful procedure behaviour', 'en', theme)).toEqual([older]);
    }
    expect(searchIds('soin douloureux enfant', 'fr')).toEqual(childCare);
    expect(searchIds('geste douloureux enfant', 'fr')).toEqual(childCare);
    expect(searchIds('gestes douloureux travail', 'fr')).toContain('regional-pain-work-plan');
    expect(searchIds('DN4 soins primaires', 'fr')).toContain('consultation-12');
    expect(searchIds('painful procedure child', 'en')).toEqual(childCare);
    expect(searchIds('soin douloureux', 'fr', 'regional-pain')).toEqual([]);
    expect(searchIds('scintigraphie SDRC', 'fr')).toEqual(['regional-pain-imaging']);
    expect(searchIds('syndrome douloureux régional complexe', 'fr')).toEqual(searchIds('SDRC', 'fr'));
  });

  it('retains the verb répéter and additional qualifications', () => {
    expect(searchIds('répéter observation', 'fr')).toEqual(['chronic-pain-pain-behaviour']);
    expect(searchIds('répéter imagerie', 'fr')).toEqual([
      'back-pain-imaging',
      'back-pain-lumbar-reassessment',
      'back-pain-lumbar-mri-review',
      'regional-pain-imaging',
    ]);
    expect(searchIds('imagerie SDRC', 'fr')).toEqual(['regional-pain-imaging']);
    expect(searchIds('douleur pendant un soin répété personne âgée', 'fr')).toEqual([]);
    expect(searchIds('soin douloureux répété enfant', 'fr')).toEqual([]);
  });

  it('preserves care qualifiers and the distinct reasons for seeking care', () => {
    expect(searchIds('douleur pendant un soin enfant', 'fr')).toEqual(childCare);
    const adult = 'chronic-pain-procedural-pain';
    const older = 'chronic-pain-pain-behaviour';
    for (const theme of ['', 'chronic-pain']) {
      expect(searchIds('pain during care', 'en', theme)).toEqual([adult, childCare[1], newborn, older]);
      expect(searchIds('pain during care behaviour', 'en', theme)).toEqual([older]);
      expect(searchIds('personne âgée douleur pendant les soins', 'fr', theme)).toEqual([older]);
      expect(searchIds('douleur pendant un soin comportement', 'fr', theme)).toEqual([older]);
      expect(searchIds('procedural pain', 'en', theme)).toEqual([adult, newborn]);
      for (const term of ['réfection de pansement', 'douleur induite par les soins'])
        expect(searchIds(term, 'fr', theme)).toEqual([adult]);
      for (const term of ['soin de plaie', 'soins de plaies'])
        expect(searchIds(term, 'fr', theme)).toEqual([
          adult,
          'chronic-pain-diabetic-foot-wound',
          'chronic-pain-diabetic-foot-follow-up',
        ]);
    }
    expect(searchIds('wound care', 'en')).toEqual([
      adult,
      'chronic-pain-diabetic-foot-wound',
      'chronic-pain-diabetic-foot-follow-up',
      'pelvic-perineal-wound',
    ]);
    expect(searchIds('risque de plaie', 'fr')).toContain('chronic-pain-diabetic-neuropathy');
    expect(searchIds('diabetes monofilament', 'en')).toEqual(['chronic-pain-diabetic-neuropathy']);
    expect(searchIds('wound care', 'en', 'pelvic')).toEqual(['pelvic-perineal-wound']);
    expect(searchIds('procedural pain', 'en', 'fibromyalgia')).toEqual([]);
    expect(searchIds('pain during care older person', 'en')).toEqual(['chronic-pain-pain-behaviour']);
    expect(searchIds('pain during care child', 'en')).toEqual([childCare[1]]);
    expect(searchIds('soins médicaux réadaptation', 'fr')).toEqual(['fibromyalgia-education-setting']);
    expect(searchIds('continuité des soins', 'fr')).toEqual(['chronic-pain-pain-clinic-handover']);
    expect(searchIds('douleur pelvienne revient', 'fr')).toContain('pelvic-return-of-pain');
    for (const prefix of ['', 'fibromyalgie ']) {
      expect(searchIds(prefix + 'ETP', 'fr')).toEqual([
        'fibromyalgia-self-management-education',
        'fibromyalgia-education-setting',
        ...(prefix ? [] : ['chronic-pain-education-follow-up']),
      ]);
      expect(searchIds(prefix + 'éducation thérapeutique', 'fr')).toContain('fibromyalgia-education-setting');
    }
  });

  it('distinguishes menstrual migraine from gestational dating', () => {
    for (const theme of ['', 'migraine']) {
      for (const term of ['period migraine', 'periods migraine', 'migraine period', 'migraine periods'])
        expect(searchIds(term, 'en', theme)).toEqual(['migraine-cycle-pattern']);
      expect(searchIds('migraine last menstrual period', 'en', theme)).toEqual([
        'migraine-pregnancy-headache',
      ]);
    }
  });

  it('keeps excluded populations separate from positive migraine pregnancy searches', () => {
    const excluded = [
      'migraine-acute-plan',
      'migraine-vomiting-route',
      'migraine-aura-timing',
      'migraine-sumatriptan-response',
      'migraine-recurrent-attacks',
    ];
    for (const theme of ['', 'migraine']) {
      const positive = [
        'migraine-pregnancy-headache',
        'migraine-topiramate-pregnancy',
        'migraine-pregnancy-rescue',
        'migraine-pregnancy-prevention',
      ];
      for (const term of ['migraine grossesse', 'grossesse migraine', 'migraine enceinte'])
        expect(searchIds(term, 'fr', theme)).toEqual(positive);
      for (const term of ['migraine pregnancy', 'migraine pregnant'])
        expect(searchIds(term, 'en', theme)).toEqual(positive);
      for (const term of ['migraine hors grossesse', 'migraine non enceinte', 'migraine pas enceinte'])
        expect(searchIds(term, 'fr', theme)).toEqual(excluded);
      expect(searchIds('migraine non enceinte vomissements', 'fr', theme)).toEqual([
        'migraine-vomiting-route',
      ]);
      expect(searchIds('migraine pas enceinte sumatriptan', 'fr', theme)).toEqual(
        searchIds('migraine not pregnant sumatriptan', 'en', theme),
      );
      expect(searchIds('migraine non enceinte topiramate', 'fr', theme)).toEqual([]);
      for (const term of ['migraine not pregnant', 'migraine non-pregnant'])
        expect(searchIds(term, 'en', theme)).toEqual(excluded);
      expect(searchIds('migraine topiramate grossesse', 'fr', theme)).toEqual([
        'migraine-topiramate-pregnancy',
        'migraine-pregnancy-prevention',
      ]);
      expect(searchIds('migraine pregnancy topiramate', 'en', theme)).toEqual([
        'migraine-topiramate-pregnancy',
        'migraine-pregnancy-prevention',
      ]);
    }
    for (const id of excluded) {
      const card = readings.find((c) => c.id === id)!;
      for (const lang of ['fr', 'en'] as const) {
        expect(searchIds(card.question[lang], lang)[0]).toBe(id);
      }
    }
    expect(searchIds('complément alimentaire', 'fr')).toEqual(searchIds('compléments alimentaires', 'fr'));
    expect(searchIds('opioïde constipation', 'fr')[0]).toBe('chronic-pain-opioid-constipation');
  });

  it('ranks warning signs before treatment options in both pregnancy and postpartum searches', () => {
    for (const theme of ['', 'migraine']) {
      expect(searchIds('céphalée grossesse urgence', 'fr', theme)[0]).toBe('migraine-pregnancy-headache');
      for (const term of ['pregnancy headache emergency', 'migraine pregnant emergency'])
        expect(searchIds(term, 'en', theme)[0]).toBe('migraine-pregnancy-headache');
      for (const term of ['céphalée post partum urgence', 'migraine accouchement urgence'])
        expect(searchIds(term, 'fr', theme)[0]).toBe('migraine-postpartum-return');
      expect(searchIds('migraine non enceinte urgence', 'fr', theme)).toEqual([]);
      expect(searchIds('migraine not pregnant emergency', 'en', theme)).toEqual([]);
    }
  });

  it.each(['fr', 'en'] as const)('keeps the eDOL follow-up periods distinct in %s', (lang) => {
    const fr = lang === 'fr';
    const duration = 'chronic-pain-edol-follow-up-duration';
    const fear = 'chronic-pain-edol-fear-movement';
    const cases: [string, string[]][] = [
      [fr ? '3 mois' : '3 months', ['chronic-pain-edol-review']],
      [fr ? '6 mois' : '6 months', ['chronic-pain-edol-trajectories']],
      [fr ? '12 mois' : '12 months', [duration]],
      [fr ? '2 ans' : '2 years', [duration, fear]],
      [fr ? '3 ans' : '3 years', [fear]],
    ];
    for (const [period, ids] of cases) {
      expect(searchIds('eDOL ' + period, lang)).toEqual(ids);
      expect(searchIds(period + ' eDOL', lang, 'chronic-pain')).toEqual(ids);
    }
    expect(searchIds(fr ? 'eDOL trois mois' : 'eDOL three months', lang)).toEqual([
      'chronic-pain-edol-review',
    ]);
    expect(searchIds(fr ? 'eDOL 3 mois' : 'eDOL 3 months', lang, 'migraine')).toEqual([]);
  });

  it.each(['fr', 'en'] as const)('treats a whole MS or SEP as the condition in %s', (lang) => {
    for (const theme of ['', 'chronic-pain', 'fibromyalgia']) {
      const ms = searchIds('multiple sclerosis', lang, theme);
      const sep = searchIds('sclérose en plaques', lang, theme);
      expect(searchIds('MS', lang, theme)).toEqual(ms);
      expect(searchIds('ms', lang, theme)).toEqual(ms);
      expect(searchIds('SEP', lang, theme)).toEqual(sep);
      expect(searchIds('sep', lang, theme)).toEqual(sep);
      expect(searchIds('AB', lang, theme)).toEqual([]);
      if (theme !== 'fibromyalgia') {
        expect(ms[0]).toBe('chronic-pain-cannabis-spasticity-ms');
        expect(sep[0]).toBe(ms[0]);
        expect(searchIds('VR', lang, theme)).toEqual(['chronic-pain-child-vr-blood-draw']);
      }
    }
  });

  it.each(['fr', 'en'] as const)('distinguishes weak opioids from weak advice in %s', (lang) => {
    const terms = lang === 'fr' ? ['opioïde faible', 'opioïdes faibles'] : ['weak opioid', 'weak opioids'];
    for (const theme of ['', 'chronic-pain'])
      for (const term of terms)
        expect(searchIds(term, lang, theme)).toEqual(['chronic-pain-joint-opioids']);
    if (lang === 'fr') {
      const doses = searchIds('faibles doses opioïdes', lang);
      expect(doses).toHaveLength(4);
      expect(searchIds('opioïdes faibles doses', lang)).toEqual(doses);
    }
  });

  it.each(['fr', 'en'] as const)('keeps the condition in standalone cannabis searches in %s', (lang) => {
    const disease = lang === 'fr' ? 'SEP' : 'MS';
    const id = 'chronic-pain-cannabis-spasticity-ms';
    // The country comparison also covers MS spasticity in England and Spain.
    const matches = [id, 'chronic-pain-dronabinol-spasticity', 'chronic-pain-cannabis-ms-cord-impression',
      'chronic-pain-cannabis-international'];
    expect(searchIds('cannabis ' + disease, lang)).toEqual(matches);
    expect(searchIds(disease + ' cannabis', lang, 'chronic-pain')).toEqual(matches);
    expect(searchIds('cannabis ' + disease, lang, 'fibromyalgia')).toEqual([]);
    expect(searchIds('cannabis', lang).length).toBeGreaterThan(1);
  });

  it('distinguishes opioid risk assessment from the reason for taking the drug', () => {
    const mood = 'chronic-pain-opioid-emotions';
    const assess = 'chronic-pain-opioid-mental-health-screening';
    expect(searchIds('souffrance psychique opioïdes', 'fr')).toEqual([assess, mood]);
    expect(searchIds('opioïde humeur', 'fr')[0]).toBe(mood);
  });

  it.each(['fr', 'en'] as const)('keeps pharmacy, cannabis and population questions distinct in %s', (lang) => {
    const fr = lang === 'fr';
    for (const theme of ['', 'chronic-pain']) {
      const match = (term: string) => searchIds(term, lang, theme);
      expect(match(fr ? 'pharmacie stigmatisation' : 'pharmacy stigma')).toEqual([
        'chronic-pain-pharmacy-stigma',
      ]);
      expect(match(fr ? 'hyperémèse cannabinoïde' : 'cannabinoid hyperemesis')).toEqual([
        'chronic-pain-cannabis-vomiting',
      ]);
      expect(match(fr ? 'analgésiques Afrique' : 'opioids Africa')).toEqual([
        'chronic-pain-opioid-access-africa',
      ]);
      expect(match(fr ? 'opioïdes faibles' : 'weak opioids')).not.toContain(
        'chronic-pain-opioid-access-africa',
      );
      expect(match(fr ? 'agitation démence' : 'dementia agitation')[0]).toBe(
        'chronic-pain-dementia-agitation',
      );
      expect(match(fr ? 'douleur chronique Alzheimer' : 'chronic pain Alzheimer')[0]).toBe(
        'chronic-pain-memory-concerns',
      );
    }
  });

  it.each(['fr', 'en'] as const)('distinguishes opioid screening settings and versions in %s', (lang) => {
    const settings = 'chronic-pain-pomi-settings';
    const general = 'consultation-opioids-misuse';
    const cancer = lang === 'fr' ? 'mésusage opioïdes cancer' : 'opioid misuse cancer';
    const other = lang === 'fr' ? 'mésusage opioïdes hors cancer' : 'opioid misuse non-cancer';
    for (const theme of ['', 'chronic-pain']) {
      for (const term of ['POMI-5F', 'POMI 5F', 'POMI5F', cancer]) {
        expect(searchIds(term, lang, theme)).toEqual([settings]);
      }
      expect(searchIds(other, lang, theme)).toEqual([general, settings]);
      expect(searchIds('POMI', lang, theme)).toEqual([settings, general]);
    }
    expect(searchIds(cancer, lang, 'migraine')).toEqual([]);
  });

  it.each(['fr', 'en'] as const)('distinguishes benzodiazepine withdrawal, renewal and co-prescription in %s', (lang) => {
    const fr = lang === 'fr';
    const rebound = 'chronic-pain-benzodiazepine-withdrawal';
    const renewal = 'chronic-pain-hypnotic-renewal';
    const methadone = 'chronic-pain-methadone-benzodiazepine';
    const oxycodone = 'chronic-pain-opioid-benzodiazepine';
    for (const theme of ['', 'chronic-pain']) {
      const match = (term: string) => searchIds(term, lang, theme);
      expect(match(fr ? 'sevrage BZD' : 'BZD withdrawal')).toEqual([rebound]);
      expect(match(fr ? 'benzodiazépines sevrage' : 'benzodiazepine withdrawal')).toEqual([rebound]);
      if (!fr) {
        expect(match('stopping benzodiazepines')).toEqual([renewal]);
        expect(match('BZD withdrawal insomnia')).toEqual([rebound]);
      }
      expect(match(fr ? 'insomnie rebond' : 'rebound insomnia')).toEqual([rebound]);
      expect(match(fr ? 'somnifère renouvellement' : 'sleeping pill renewal')).toEqual([renewal]);
      expect(match(fr ? 'renouvellement BZD' : 'BZD renewal')).toEqual([renewal]);
      expect(match(fr ? 'renouvellement hypnotique' : 'hypnotic renewal')).toEqual([renewal]);
      expect(match(fr ? 'méthadone BZD' : 'methadone BZD')).toEqual([methadone]);
      expect(match('oxycodone BZD')).toEqual([oxycodone]);
      expect(match(fr ? 'opioïdes BZD' : 'opioid BZD')).toEqual(
        fr ? [oxycodone, methadone] : [methadone, oxycodone],
      );
    }
  });

  it.each(['fr', 'en'] as const)('finds hepatitis C care, staff burnout and primary care POMI in %s', (lang) => {
    const fr = lang === 'fr';
    const treatment = 'chronic-pain-hepatitis-c-access';
    for (const theme of ['', 'chronic-pain']) {
      const match = (term: string) => searchIds(term, lang, theme);
      expect(match(fr ? 'VHC' : 'HCV')).toEqual([treatment]);
      expect(match('FANTASIO')).toEqual([treatment]);
      expect(match(fr ? 'hépatite C substitution' : 'hepatitis C opioid')).toEqual([treatment]);
      expect(match(fr ? 'pharmacie épuisement' : 'pharmacy burnout')).toEqual(['chronic-pain-pharmacy-burnout']);
      expect(match(fr ? 'burn-out pharmacie' : 'pharmacist stress')).toEqual(['chronic-pain-pharmacy-burnout']);
      expect(match(fr ? 'fatigue pharmacien' : 'pharmacist fatigue')).toEqual(['chronic-pain-pharmacy-burnout']);
      expect(match(fr ? 'POMI en ville' : 'primary care POMI')).toEqual(['chronic-pain-pomi-settings']);
    }
  });

  it.each(['fr', 'en'] as const)('keeps the explicit cancer scope of fentanyl decisions in %s', (lang) => {
    const fr = lang === 'fr';
    const outside = 'chronic-pain-noncancer-fentanyl';
    const cancer = 'chronic-pain-cancer-transmucosal-fentanyl';
    for (const theme of ['', 'chronic-pain']) {
      const match = (term: string) => searchIds(term, lang, theme);
      for (const term of fr
        ? ['fentanyl hors cancer', 'fentanyl sans cancer', 'fentanyl non cancéreux']
        : ['fentanyl non-cancer pain', 'fentanyl without cancer'])
        expect(match(term)).toEqual([outside]);
      expect(match(fr ? 'fentanyl transmuqueux cancer' : 'transmucosal fentanyl cancer')).toEqual([
        cancer,
        'chronic-pain-cancer-predictable-procedure',
      ]);
      expect(match(fr ? 'opioïde renouvellement anticipé' : 'opioid early refill')).toEqual([
        'chronic-pain-early-opioid-refill',
      ]);
      expect(match(fr ? 'POMI hors cancer' : 'POMI non-cancer')).toEqual([
        'consultation-opioids-misuse',
        'chronic-pain-pomi-settings',
      ]);
      expect(match('POMI cancer')).toEqual(['chronic-pain-pomi-settings']);
    }
  });

  it.each(['fr', 'en'] as const)('locates chemotherapy sensory loss, codeine and daily life in %s', (lang) => {
    const fr = lang === 'fr';
    for (const theme of ['', 'chronic-pain']) {
      const match = (term: string) => searchIds(term, lang, theme);
      expect(match(fr ? 'chimiothérapie pieds engourdis' : 'chemotherapy numb feet')).toEqual([
        'chronic-pain-chemotherapy-numbness',
        'chronic-pain-cancer-neuropathy-follow-up',
      ]);
      expect(match('codeine CYP2D6')).toEqual(['chronic-pain-codeine-cyp2d6']);
      expect(match(fr ? 'drépanocytose travail' : 'sickle cell work')).toEqual([
        'chronic-pain-sickle-cell-daily-life',
      ]);
    }
  });

  it.each(['fr', 'en'] as const)('keeps flare timing distinct from fentanyl eligibility in %s', (lang) => {
    const fr = lang === 'fr';
    const timing = 'chronic-pain-cancer-flare-timing';
    const prevention = 'chronic-pain-cancer-predictable-procedure';
    const fentanyl = 'chronic-pain-cancer-transmucosal-fentanyl';
    expect(searchIds(fr ? 'fin de dose' : 'end of dose', lang)).toEqual([timing]);
    expect(searchIds(fr ? 'ADP fin de dose' : 'BTcP end of dose', lang)).toEqual([timing]);
    expect(searchIds(fr ? 'ADP' : 'BTcP', lang)).toEqual([timing, fentanyl, prevention]);
    expect(searchIds(fr ? 'geste prévisible cancer' : 'predictable procedure cancer', lang))
      .toEqual([prevention]);
    expect(searchIds('fentanyl', lang)).toEqual([
      'chronic-pain-cancer-opioid-overdose',
      'chronic-pain-fentanyl-patch-transfer',
      'chronic-pain-fentanyl-patch-ingestion',
      'chronic-pain-fentanyl-patch-heat',
      'chronic-pain-fentanyl-patch-change',
      fentanyl,
      'chronic-pain-noncancer-fentanyl',
      'chronic-pain-fentanyl-switch',
      prevention,
    ]);
    expect(searchIds(fr ? 'fentanyl transmuqueux' : 'transmucosal fentanyl', lang))
      .toEqual([fentanyl, 'chronic-pain-noncancer-fentanyl', prevention]);
  });

  it('distinguishes overdose prevention from a dose review citing the prevention guideline', () => {
    for (const theme of ['', 'chronic-pain']) {
      expect(searchIds('prévenir une surdose opioïdes', 'fr', theme)).toEqual([
        'chronic-pain-opioid-storage',
        'chronic-pain-methadone-benzodiazepine',
      ]);
      expect(searchIds('éviter un surdosage', 'fr', theme)[0]).toBe('chronic-pain-child-tramadol-drops');
      // The direct dose question stays first. The review also addresses
      // why a change in symptom scores cannot establish opioid sparing.
      expect(searchIds('cannabis réduire opioïde', 'fr', theme)).toEqual([
        'chronic-pain-cannabis-opioid-reduction',
        'chronic-pain-nabilone-dependence',
      ]);
      expect(readings.find((c) => c.id === 'chronic-pain-nabilone-dependence')?.caution.fr)
        .toContain('ne prouve ni une abstinence durable ni la possibilité de réduire un traitement opioïde');
    }
  });

  it.each(['fr', 'en'] as const)('prioritises cancer emergencies without confusing dose and back pain in %s', (lang) => {
    const fr = lang === 'fr';
    const terms = fr
      ? ['cancer mal de dos', 'cancer douleur dos', 'douleur cancer urgence', 'cancer faiblesse jambes']
      : ['cancer back pain', 'back pain cancer', 'cancer pain emergency', 'cancer leg weakness'];
    const general = 'chronic-pain-opioid-overdose';
    const cancer = 'chronic-pain-cancer-opioid-overdose';
    for (const theme of ['', 'chronic-pain']) {
      for (const term of terms) {
        const ids = searchIds(term, lang, theme);
        expect(ids[0]).toBe('chronic-pain-cancer-spinal-emergency');
        expect(ids).not.toContain('chronic-pain-cancer-flare-timing');
      }
      const overdose = fr ? 'surdose opioïdes' : 'opioid overdose';
      expect(searchIds(overdose, lang, theme)[0]).toBe(general);
      if (fr) expect(searchIds('surdosage opioïdes', lang, theme)[0]).toBe(general);
      expect(searchIds(overdose + ' cancer', lang, theme)).toEqual([cancer]);
      expect(searchIds(fr ? 'fentanyl surdosage' : 'fentanyl overdose', lang, theme)).toEqual(
        fr ? [cancer] : [
          cancer,
          'chronic-pain-fentanyl-patch-transfer',
          'chronic-pain-fentanyl-patch-ingestion',
          'chronic-pain-fentanyl-patch-heat',
          'chronic-pain-fentanyl-patch-change',
        ],
      );
      const outside = searchIds(fr ? 'surdose opioïdes hors cancer' : 'opioid overdose non-cancer', lang, theme);
      expect(outside[0]).toBe(general);
      expect(outside).not.toContain(cancer);
    }
  });

  it.each(['fr', 'en'] as const)('separates missing diary data, mood and alerts in %s', (lang) => {
    const fr = lang === 'fr';
    expect(searchIds(fr ? 'eDOL journal incomplet' : 'eDOL incomplete diary', lang))
      .toEqual(['chronic-pain-diary-gaps']);
    expect(searchIds(fr ? 'eDOL moral' : 'eDOL mood', lang)).toEqual([
      'chronic-pain-activity-mood',
      'chronic-pain-edol-trajectories',
    ]);
    expect(searchIds(fr ? 'alerte à distance' : 'remote alert', lang)).toEqual(['chronic-pain-remote-alert']);
  });

  it.each(['fr', 'en'] as const)('keeps childhood ingestion distinct from dosing and surgery in %s', (lang) => {
    const fr = lang === 'fr';
    const ingestion = 'chronic-pain-child-opioid-ingestion';
    const drops = 'chronic-pain-child-tramadol-drops';
    const apnoea = 'chronic-pain-child-codeine-apnoea';
    for (const theme of ['', 'chronic-pain']) {
      const match = (term: string) => searchIds(term, lang, theme);
      const alerts = fr
        ? ['surdosage codéine enfant', 'codéine ingestion enfant']
        : ['child codeine overdose', 'child codeine ingestion'];
      for (const term of alerts) expect(match(term)).toEqual([ingestion]);
      expect(match(fr ? 'enfant opioïdes intoxication' : 'opioid overdose child')).toEqual([
        ingestion,
        'chronic-pain-fentanyl-patch-ingestion',
      ]);
      expect(match(fr ? 'tramadol ingestion enfant' : 'child tramadol ingestion'))
        .toEqual([ingestion, drops]);
      expect(match(fr ? 'surdosage tramadol enfant' : 'child tramadol overdose'))
        .toEqual([ingestion, drops]);
      expect(match(fr ? 'tramadol enfant' : 'child tramadol')).toEqual([ingestion, drops, apnoea]);
      expect(match(fr ? 'erreur tramadol enfant' : 'child tramadol error')).toEqual([drops]);
      expect(match(fr ? 'tramadol gouttes' : 'tramadol drops')).toEqual([drops]);
      expect(match(fr ? 'codéine amygdalectomie' : 'codeine tonsillectomy')).toEqual([apnoea]);
      expect(match(fr ? 'codéine apnées' : 'codeine apnea')).toEqual([apnoea]);
      expect(match(fr ? 'codéine enfant' : 'codeine child')).toEqual([ingestion, apnoea]);
      expect(match('codeine childbearing')).toEqual([]);
      expect(match(fr ? 'agitation démence' : 'dementia agitation'))
        .toEqual(['chronic-pain-dementia-agitation', 'chronic-pain-nabilone-parkinson',
          'chronic-pain-cannabis-dementia-observed-pain']);
      expect(match(fr ? 'eDOL résultats' : 'eDOL results')).toEqual(['chronic-pain-edol-review']);
      expect(match(fr ? 'eDOL utilité' : 'eDOL usefulness')).toEqual(['chronic-pain-edol-review']);
    }
  });

  it.each(['fr', 'en'] as const)('distinguishes patch transfer, excess, heat and missed changes in %s', (lang) => {
    const fr = lang === 'fr';
    const transfer = 'chronic-pain-fentanyl-patch-transfer';
    const heat = 'chronic-pain-fentanyl-patch-heat';
    const change = 'chronic-pain-fentanyl-patch-change';
    const ingestion = 'chronic-pain-child-opioid-ingestion';
    for (const theme of ['', 'chronic-pain']) {
      const match = (term: string) => searchIds(term, lang, theme);
      const mouth = 'chronic-pain-fentanyl-patch-ingestion';
      const contact = fr
        ? ['patch collé enfant', 'patch sur un proche']
        : ['patch stuck child', 'patch on relative'];
      for (const term of contact) expect(match(term)).toEqual([transfer]);
      const both = fr
        ? ['intoxication patch enfant', 'enfant patch fentanyl', 'bébé patch fentanyl', 'nourrisson patch']
        : ['child patch poisoning', 'child fentanyl patch', 'baby fentanyl patch', 'infant fentanyl patch'];
      for (const term of both) expect(match(term)).toEqual([transfer, mouth]);
      const oral = fr
        ? ['patch avalé', 'patch mis à la bouche', 'bébé a avalé un patch', 'nourrisson a léché un patch', 'patch mâché']
        : ['swallowed patch', 'patch in mouth', 'baby swallowed patch', 'child licked patch', 'chewed patch'];
      for (const term of oral) expect(match(term)).toEqual([mouth]);
      expect(match(fr ? 'enfant codéine avalée' : 'child swallowed codeine')).toEqual([ingestion]);
      expect(match(fr ? 'fièvre patch' : 'fever patch')).toEqual([heat]);
      expect(match(fr ? 'bouillotte fentanyl' : 'fentanyl hot water bottle')).toEqual([heat]);
      expect(match(fr ? 'trop de patchs' : 'too many patches')).toEqual([change]);
      expect(match(fr ? 'changer patch' : 'change patch')).toEqual([change]);
      expect(match(fr ? 'patch fentanyl oubli' : 'missed patch change')).toEqual([change]);
      expect(match(fr ? 'patch fentanyl' : 'fentanyl patch')).toEqual([transfer, mouth, heat, change]);
      expect(match(fr ? 'codéine ingestion enfant' : 'child codeine ingestion')).toEqual([ingestion]);
      expect(match(fr ? 'patch enfant avalé' : 'child swallowed patch')).toEqual([mouth]);
      expect(match('ACTIQ ABSTRAL')).toEqual([
        'chronic-pain-fentanyl-switch',
        'chronic-pain-cancer-transmucosal-fentanyl',
      ]);
    }
  });

  it.each(['fr', 'en'] as const)('puts emergency instructions first for respiratory symptoms with opioids in %s', (lang) => {
    const fr = lang === 'fr';
    const general = 'chronic-pain-opioid-overdose';
    const cancer = 'chronic-pain-cancer-opioid-overdose';
    const restart = 'chronic-pain-methadone-restart';
    const combination = 'chronic-pain-methadone-benzodiazepine';
    for (const theme of ['', 'chronic-pain']) {
      const match = (term: string) => searchIds(term, lang, theme);
      const signs = fr
        ? ['opioïdes respiration lente', 'opioïdes respiration ralentie', 'opioïdes urgence respiratoire']
        : ['opioids slow breathing', 'opioids slowed breathing', 'opioid respiratory emergency'];
      for (const term of signs) expect(match(term).slice(0, 2)).toEqual([general, cancer]);
      expect(match(fr ? 'surdosage méthadone' : 'methadone overdose')).toEqual([restart, combination]);
      expect(match(fr ? 'méthadone respiration ralentie' : 'methadone slowed breathing')).toEqual([
        restart,
        combination,
      ]);
      expect(match(fr ? 'méthadone benzodiazépine' : 'methadone benzodiazepine')).toEqual([combination]);
      expect(match(fr ? 'cancer surdose opioïdes' : 'cancer opioid overdose')).toEqual([cancer]);
    }
  });

  it.each(['fr', 'en'] as const)('prioritises overdose and keeps the alert pathway accessible in %s', (lang) => {
    const fr = lang === 'fr';
    const general = 'chronic-pain-opioid-overdose';
    const cancer = 'chronic-pain-cancer-opioid-overdose';
    for (const theme of ['', 'chronic-pain']) {
      expect(searchIds(fr ? 'urgence opioïdes' : 'opioid emergency', lang, theme)[0]).toBe(general);
      expect(searchIds(fr ? 'urgence opioïdes cancer' : 'opioid emergency cancer', lang, theme))
        .toEqual([cancer]);
      expect(searchIds(fr ? 'intoxication opioïdes cancer' : 'opioid poisoning cancer', lang, theme))
        .toEqual([cancer]);
      expect(searchIds(fr ? 'intoxication opioïdes' : 'opioid poisoning', lang, theme))
        .toEqual([
          general,
          cancer,
          'chronic-pain-child-opioid-ingestion',
          ...(fr ? ['chronic-pain-fentanyl-patch-ingestion'] : []),
        ]);
      expect(searchIds(fr ? 'alertes à distance' : 'remote alerts', lang, theme))
        .toEqual(['chronic-pain-remote-alert']);
      expect(searchIds(fr ? 'avis à distance' : 'remote advice', lang, theme))
        .toContain('chronic-pain-waiting-for-clinic');
      expect(searchIds(fr ? 'signe d’alerte' : 'warning signs', lang, theme))
        .toContain('chronic-pain-waiting-for-clinic');
      expect(searchIds(fr ? 'prévention neuropathie chimio' : 'chemotherapy neuropathy prevention', lang, theme)[0])
        .toBe('chronic-pain-cancer-neuropathy-prevention');
      expect(searchIds(fr ? 'QoLibri remboursement' : 'QoLibri reimbursement', lang, theme))
        .toEqual(['chronic-pain-qolibri-evidence']);
      expect(searchIds('tramadol refill', 'en', theme)).toEqual(['chronic-pain-tramadol-duration']);
      expect(searchIds(fr ? 'alerte à distance' : 'remote alert', lang, theme)[0])
        .toBe('chronic-pain-remote-alert');
      expect(searchIds(fr ? 'surdosage opioïdes cancer' : 'opioid poisoning cancer', lang, theme))
        .toEqual([cancer]);
      expect(searchIds(fr ? 'surdosage opioïdes hors cancer' : 'opioid poisoning non-cancer', lang, theme))
        .toEqual([general]);
      expect(searchIds(fr ? 'urgences tramadol' : 'tramadol emergency care', lang, theme)[0])
        .toBe('chronic-pain-tramadol-duration');
    }
  });

  it.each(['fr', 'en'] as const)('keeps device acronyms and mixed pain distinct in %s', (lang) => {
    const fr = lang === 'fr';
    expect(searchIds('TENS', lang)).toEqual([
      'chronic-pain-nerve-pain-stimulation',
      'chronic-pain-child-tens-trial',
      // The focal neuropathic decision weighs a lidocaine plaster against TENS.
      'chronic-pain-neuropathic-focal-topical',
      'fibromyalgia-local-pain-tens',
      'fibromyalgia-vagus-nerve-stimulation',
    ]);
    expect(searchIds(fr ? 'TENS ado' : 'TENS teenager', lang)).toEqual(['chronic-pain-child-tens-trial']);
    expect(searchIds(fr ? 'VR enfant' : 'VR child', lang)).toEqual(['chronic-pain-child-vr-blood-draw']);
    expect(searchIds(fr ? 'tendons' : 'tendon', lang)).toContain('chronic-pain-shoulder-rehab');
    expect(searchIds(fr ? 'DN4 discordant' : 'discordant DN4', lang))
      .toEqual(['chronic-pain-dn4-discordance']);
    for (const term of fr ? ['douleur mixte', 'douleurs mixtes'] : ['mixed pain', 'mixed pains']) {
      expect(searchIds(term, lang)).toEqual(['chronic-pain-mixed-mechanisms']);
    }
    expect(searchIds(fr ? 'consultation douleur mixte' : 'mixed pain clinic', lang))
      .toContain('chronic-pain-child-pain-referral');
  });

  it.each(['fr', 'en'] as const)('uses only labelled presentation codes in %s', (lang) => {
    const order = Object.values(clinicalOrder).flat();
    const codes = new Map<string, Set<string>>();
    for (const card of readings) {
      for (const { locator } of card.sources) {
        for (const hit of locator[lang].matchAll(/\bCIP (\d{5} \d{3} \d{3} \d \d)\b/g)) {
          const ids = codes.get(hit[1]) ?? new Set<string>();
          ids.add(card.id);
          codes.set(hit[1], ids);
        }
      }
    }
    expect(codes.size).toBe(6);
    expect(searchIds('CIP', lang)).toEqual(order.filter((id) =>
      Array.from(codes.values()).some((group) => group.has(id)),
    ));
    for (const [presentation, group] of codes) {
      const expected = order.filter((id) => group.has(id));
      expect(searchIds('CIP ' + presentation, lang)).toEqual(expected);
      expect(searchIds(presentation.replace(/ /g, ''), lang)).toEqual(expected);
    }
    expect(searchIds('CIP', lang, 'chronic-pain')).toEqual([]);
  });

  it('distinguishes home practice, recordings, injectable treatments and oral drugs', () => {
    expect(searchIds('hypnose domicile', 'fr')[0]).toBe('chronic-pain-home-self-hypnosis');
    expect(searchIds('self hypnosis audio', 'en')).toEqual(['chronic-pain-self-hypnosis-audio']);
    expect(searchIds('migraine injection', 'fr')).toEqual(['migraine-cgrp-injections']);
    expect(searchIds('eptinezumab hospital', 'en')).toEqual(['migraine-eptinezumab-hospital']);
    expect(searchIds('migraine gépants', 'fr')).toEqual(['migraine-gepants-indications']);
    expect(searchIds('AQUIPTA', 'fr')).toEqual([
      'migraine-atogepant-coverage',
      'migraine-gepants-indications',
    ]);
  });

  it('separates postpartum assessment, breastfeeding and post-chemotherapy options', () => {
    for (const term of ['migraine post-partum', 'céphalée post partum', 'migraine après accouchement'])
      expect(searchIds(term, 'fr')[0]).toBe('migraine-postpartum-return');
    for (const term of ['postpartum', 'post partum'])
      expect(searchIds(term, 'en')).toEqual(['migraine-postpartum-return', 'pelvic-perineal-wound']);
    expect(searchIds('allaitement sumatriptan', 'fr')).toEqual(['migraine-breastfeeding-sumatriptan']);
    expect(searchIds('gabapentine chimio', 'fr')).toEqual(['chronic-pain-cancer-neuropathy-alternatives']);
    expect(searchIds('CIPN', 'en')).toEqual([
      'chronic-pain-cancer-neuropathy-alternatives',
      'chronic-pain-cancer-neuropathy-function',
    ]);
  });

  it('requires pregnancy evidence beyond a theme and distinguishes INNOVA from innovation', () => {
    for (const [lang, term] of [
      ['fr', 'douleur pelvienne grossesse'],
      ['en', 'pelvic pain pregnancy'],
    ] as const) {
      expect(searchIds(term, lang)).toEqual(['pelvic-urgent-lower-pain']);
      expect(searchIds(term, lang, 'endometriosis')).toEqual([]);
      expect(searchIds('INNOVA', lang)).toEqual(['fibromyalgia-oral-options-evidence']);
      expect(searchIds('innovation', lang)).toContain('endometriosis-saliva-test');
    }
    expect(searchIds('endométriose grossesse', 'fr')).toContain('endometriosis-trying-to-conceive');
    expect(searchIds('endometriosis pregnancy', 'en')).toContain('endometriosis-trying-to-conceive');
  });
  it('keeps longer queries specific', () => {
    expect(searchIds('vulvodynia', 'en')).toEqual(['pelvic-vulvar-care', 'pelvic-vulvar-burning']);
    expect(searchIds('personne âgée comportement', 'fr')).toEqual(['chronic-pain-pain-behaviour']);
    expect(searchIds('period pain endometriosis', 'en')).toEqual([
      'endometriosis-period-pain',
      'endometriosis-adolescent-referral',
      'endometriosis-saliva-test',
      'endometriosis-work-adjustments',
    ]);
    expect(searchIds('period pain urinary fever', 'en')).toEqual([]);
    expect(searchIds('vulvodynie douleurs pendant les rapports', 'fr')).toEqual([
      'pelvic-vulvar-care',
    ]);
    expect(searchIds('douleur pendant les rapports endométriose', 'fr')).toEqual([
      'endometriosis-period-pain',
    ]);
    expect(searchIds('malaise après effort journal', 'fr')).toEqual(['fatigue-energy']);
  });
  it('finds the same theme with both French spellings', () => {
    for (const theme of ['', 'arthritis']) {
      const expected = searchIds('spondyloarthrite', 'fr', theme);
      expect(expected).toContain('arthritis-peripheral-signs');
      expect(searchIds('spondylarthrite', 'fr', theme)).toEqual(expected);
    }
  });
  it.each([
    ['fr', 'gonarthrose genouillère', 'chronic-pain-knee-brace'],
    ['fr', 'gonarthrose chute', 'chronic-pain-knee-falls'],
    ['fr', 'gonarthrose rendez-vous', 'chronic-pain-knee-follow-up'],
    ['fr', 'fatigue chronique TCC', 'fatigue-cbt-choice'],
    ['en', 'chronic fatigue CBT', 'fatigue-cbt-choice'],
    ['fr', 'fatigue chronique effets secondaires', 'fatigue-medicine-tolerance'],
    ['en', 'migraine prevention duration', 'migraine-prevention-duration'],
    ['en', 'spondyloarthritis NSAIDs', 'arthritis-nsaid-review'],
    ['en', 'postpartum perineal pain', 'pelvic-perineal-wound'],
  ] as const)('prioritises the consultation question for %s %s', (lang, term, id) => {
    expect(searchIds(term, lang)[0]).toBe(id);
  });
  it('distinguishes CRPS from CRP in both languages', () => {
    const all = [...readings, ...consultations];
    const regional = Object.values(clinicalOrder)
      .flat()
      .filter((id) => all.some((c) => c.id === id && c.area === 'regional-pain'));
    for (const lang of ['fr', 'en'] as const) {
      expect(searchIds('CRPS', lang)).toEqual(regional);
      expect(searchIds('SDRC', lang)).toEqual(regional);
      expect(searchIds('CRP', lang)).toEqual(['consultation-13']);
      expect(searchIds('CRP calprotectin', lang)).toEqual(['consultation-13']);
    }
  });
  it.each(['low back pain', 'Low-back pains'])('keeps the complete lumbar list for %s', (term) => {
    const lumbar = searchIds('lombalgie', 'fr', 'back-pain');
    expect(lumbar).toContain('back-pain-imaging');
    expect(searchIds(term, 'en', 'back-pain')).toEqual(lumbar);
    // The audio decision discusses a trial in veterans with chronic low back pain.
    expect(searchIds(term, 'en')).toEqual([
      ...lumbar,
      'chronic-pain-opioids-start',
      'chronic-pain-self-hypnosis-audio',
      // The long-term neurostimulation decision names non-surgical low back pain.
      'chronic-pain-neuromodulation-long-term',
    ]);
    expect(searchIds('low back pain opioids', 'en')).toEqual(['chronic-pain-opioids-start']);
    expect(searchIds('knee low intensity exercise', 'en')).toContain('chronic-pain-knee-exercise');
  });
  it.each([
    'period pain',
    'Period-pains?',
    'painful period',
    'painful periods',
    'menstrual pain',
    'menstrual pains',
  ])('matches the menstrual decisions for %s', (term) => {
    const expected = [
      'endometriosis-period-pain',
      'endometriosis-adolescent-referral',
      'pelvic-period-pain-relief',
    ];
    for (const theme of ['', 'endometriosis', 'pelvic']) {
      expect(searchIds(term, 'en', theme)).toEqual(expected.filter((id) => id.startsWith(theme)));
    }
  });
  it.each([
    'period pain relief',
    'period pains relief',
    'period pain without medication',
    'What can help period pain without medication, and when should the patient be reassessed?',
  ])('finds only the pelvic decision for %s with or without a theme', (term) => {
    for (const theme of ['', 'pelvic']) {
      expect(searchIds(term, 'en', theme)).toEqual(['pelvic-period-pain-relief']);
    }
    expect(searchIds(term, 'en', 'endometriosis')).toEqual([]);
  });
  it('keeps the temporal meaning of periods of relief in the bowel theme', () => {
    expect(searchIds('periods of relief', 'en', 'bowel')).toEqual(['bowel-explain-diagnosis', 'bowel-peppermint-oil']);
    expect(searchIds('periods of relief', 'en')).toContain('bowel-explain-diagnosis');
  });
  it.each(['fibromyalgie compléments', 'fibromyalgie complement'])(
    'limits %s to supplements',
    (term) => {
      for (const theme of ['', 'fibromyalgia']) {
        expect(searchIds(term, 'fr', theme)).toEqual([
          'fibromyalgia-diet-supplements',
          'fibromyalgia-supplement-claims',
          'fibromyalgia-melatonin-carnitine',
        ]);
      }
    },
  );
  it.each([
    ['en', 'standing long periods', ['chronic-pain-hip-walking', 'endometriosis-work-adjustments']],
    ['en', 'shorter periods', ['regional-pain-mobilisation']],
    ['en', 'periods immobile', ['fatigue-immobility-checks']],
    ['en', 'periods migraine', ['migraine-cycle-pattern']],
    ['en', 'period pain hip', ['chronic-pain-hip-walking']],
    ['en', 'period pain fever', ['pelvic-period-pain-relief']],
    ['en', 'period pain urinary', ['endometriosis-period-pain']],
    ['fr', 'règles douloureuses', ['endometriosis-period-pain', 'endometriosis-adolescent-referral', 'pelvic-period-pain-relief']],
    [
      'fr',
      'examens complémentaires',
      [
        'fibromyalgia-new-symptom',
        'fatigue-initial-workup',
        'bowel-follow-up',
        'chronic-pain-dn4-discordance',
        'regional-pain-atypical-onset',
        'endometriosis-preoperative-review',
      ],
    ],
    [
      'fr',
      'compléments alimentaires',
      [
        'fibromyalgia-diet-supplements',
        'fibromyalgia-supplement-claims',
        'fibromyalgia-melatonin-carnitine',
        'endometriosis-complementary-care',
      ],
    ],
    ['fr', 'gluten maladie cœliaque', ['bowel-gluten-before-tests', 'fatigue-initial-workup']],
  ] as const)('preserves the full list for %s %s', (lang, term, expected) => {
    expect(searchIds(term, lang)).toEqual(expected);
  });
  it.each([
    ['fr', 'cervicalgie'],
    ['fr', 'CERVICALGIES'],
    ['fr', 'douleur du cou'],
    ['fr', 'Douleurs au cou ?'],
    ['fr', 'douleurs cervicales'],
    ['fr', 'mal au cou'],
    ['en', 'neck pain'],
    ['en', 'Neck-pain'],
    ['en', 'pain in the neck'],
    ['en', 'neck ache'],
  ] as const)('returns only neck decisions for %s %s, with and without a theme', (lang, term) => {
    for (const theme of ['', 'back-pain']) {
      expect(searchIds(term, lang, theme)).toEqual([
        'back-pain-neck-urgent',
        'back-pain-neck-imaging',
        'back-pain-neck-mobility',
      ]);
    }
  });
  it.each([
    ['fr', 'masse du cou'],
    ['fr', 'douleur mâchoire'],
    ['fr', 'douleur du cou masse'],
    ['en', 'neck mass'],
    ['en', 'jaw pain'],
    ['en', 'neck pain jaw'],
  ] as const)('retains the jaw warning for %s %s', (lang, term) => {
    for (const theme of ['', 'jaw']) {
      expect(searchIds(term, lang, theme)).toContain('jaw-warning-signs');
    }
  });
  it.each([
    ['fr', 'arthrose hanche marche', 'hip-walking', 'knee-weight'],
    ['en', 'hip osteoarthritis walking', 'hip-walking', 'knee-weight'],
    ['fr', 'gonarthrose poids', 'knee-weight', 'hip-walking'],
    ['fr', 'coxarthrose prothèse', 'joint-replacement', 'knee-weight'],
    ['fr', 'douleur neuropathique cicatrice', 'nerve-pain-stimulation', 'nerve-pain-review'],
    ['en', 'neuropathic pain scar', 'nerve-pain-stimulation', 'nerve-pain-review'],
    ['fr', 'douleur nerveuse médicament', 'nerve-pain-review', 'hip-walking'],
  ] as const)('targets %s clinical decisions for %s', (lang, term, expected, unrelated) => {
    const { container } = render(
      <MemoryRouter>
        <PracticeMatches term={term} lang={lang} onChoose={() => {}} />
      </MemoryRouter>,
    );
    const ids = Array.from(container.querySelectorAll('a[data-question]'), (a) =>
      a.getAttribute('data-question'),
    );
    expect(ids[0]).toBe('chronic-pain-' + expected);
    expect(ids).not.toContain('chronic-pain-' + unrelated);
  });
  it.each([
    ['fr', 'migraine surconsommation'],
    ['en', 'migraine medication overuse'],
  ] as const)('keeps risk, assessment and support available for %s %s', (lang, term) => {
    const matches = searchIds(term, lang, 'migraine');
    expect(matches).toEqual(
      expect.arrayContaining([
        'consultation-14',
        'migraine-overuse-headache',
        'migraine-overuse-support',
      ]),
    );
    expect(matches.indexOf('migraine-overuse-headache')).toBeLessThan(
      matches.indexOf('migraine-overuse-support'),
    );
  });
  it.each([
    ['fr', 'spondyloarthrite sport', 'arthritis-sport-safety'],
    ['en', 'spondyloarthritis fracture', 'arthritis-fall'],
    ['fr', 'cancer rémission', 'chronic-pain-cancer-remission'],
    ['en', 'social worker', 'chronic-pain-social-support'],
  ] as const)('finds the follow-up decision for %s %s', (lang, term, id) => {
    const area = readings.find((c) => c.id === id)!.area;
    expect(searchIds(term, lang, area)).toContain(id);
  });
  it('rejects a link combining a different population and decision', async () => {
    visit(practicePath('fatigue', exerciseId));
    expect(await screen.findByText(/Parcours indisponible/)).toBeVisible();
  });
});
