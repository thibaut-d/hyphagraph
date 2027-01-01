import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DiscoveryGuide } from '../DiscoveryGuide';
// DiscoveryGuide loads this page lazily. Load it here, outside the timed queries.
import { PracticeMatches } from '../PracticeGuide';
import { areas, discoveryPath, tagged } from '../discovery';
import { publicReadingParams } from '../discoveryLinks';
import { commonArea, needs, practicePath, tasksFor } from '../practiceNav';
import { practiceSubjects, subjectOf, subjectPath } from '../practiceSubjects';
import { readings } from '../practiceReadings.json';
import consultations from '../consultationReadings.json';
import { studyTopics } from '../studyReading';

const common = [...readings, ...consultations].filter((c) => c.area === commonArea);
const visibleText = (s: string) => s.replace(/\s+/gu, ' ');
const subject = (id: string) => practiceSubjects.find((s) => s.id === id)!;
const question = (id: string) => common.find((c) => c.id === id)!.question;

function visit(path: string, { lang = 'fr' as 'fr' | 'en', physician = true } = {}) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <DiscoveryGuide
        physician={physician}
        lang={lang}
        renderQuestions={() => null}
        guidance={null}
      />
    </MemoryRouter>,
  );
}
const shown = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>('[data-question]'), (a) => a.dataset.question!);

function matches(theme: string, lang: 'fr' | 'en' = 'fr') {
  return render(
    <MemoryRouter initialEntries={['/?mode=physician&clinicalTheme=' + theme]}>
      <PracticeMatches
        term={lang === 'fr' ? 'opioïdes' : 'opioids'}
        lang={lang}
        onChoose={() => {}}
      />
    </MemoryRouter>,
  );
}

describe('Physician subjects for the chronic pain theme', () => {
  it('files every question of the theme, and only those, under at least one subject', () => {
    const filed = new Set(practiceSubjects.flatMap((s) => s.questions));
    // A new card must be added to practiceSubjects.json to stay reachable from home.
    expect(common.map((c) => c.id).filter((id) => !filed.has(id))).toEqual([]);
    expect([...filed].filter((id) => !common.some((c) => c.id === id))).toEqual([]);
    for (const s of practiceSubjects) expect(new Set(s.questions).size).toBe(s.questions.length);
    expect(new Set(practiceSubjects.map((s) => s.id)).size).toBe(practiceSubjects.length);
  });

  it.each(['fr', 'en'] as const)('replaces the single row on the home page in %s', async (lang) => {
    const { container } = visit('/?mode=physician', { lang });
    for (const s of practiceSubjects)
      expect(screen.getByText(s[lang]).closest('a')).toHaveAttribute('href', subjectPath(s));
    expect(screen.queryByText(areas[commonArea][lang])).toBeNull();
    // Themes without a study in the catalogue have no row of their own.
    const withStudies = new Set(studyTopics().map((entry) => tagged(entry).area));
    const others = Object.keys(areas).filter((id) => id !== commonArea && withStudies.has(id));
    expect(others.length).toBeGreaterThan(5);
    const links = Array.from(container.querySelectorAll('a'), (a) => [
      a.getAttribute('href'),
      a.textContent,
    ]);
    for (const id of others)
      expect(links).toContainEqual([discoveryPath(true, { area: id }), areas[id][lang]]);
  });

  it('leaves the Researcher home unchanged', () => {
    visit('/?mode=research', { physician: false });
    expect(screen.getByText(areas[commonArea].fr)).toBeVisible();
    expect(screen.queryByText(subject('cannabis').fr)).toBeNull();
  });

  it.each(practiceSubjects.map((s) => [s.id, s] as const))(
    'lists exactly the questions of %s',
    async (_, s) => {
      const { container } = visit(subjectPath(s));
      expect(await screen.findByRole('heading', { level: 2, name: s.fr })).toBeVisible();
      expect(shown(container).sort()).toEqual([...s.questions].sort());
    },
  );

  it('combines a subject with a clinical need', async () => {
    const { container } = visit(subjectPath(subject('cancer')) + '&clinicalNeed=refer');
    await screen.findByRole('heading', { level: 2, name: subject('cancer').fr });
    const ids = shown(container);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.length).toBeLessThan(subject('cancer').questions.length);
    for (const id of ids) expect(subject('cancer').questions).toContain(id);
  });

  it.each(needs.flatMap((need) => (['fr', 'en'] as const).map((lang) => ({ need, lang }))))(
    'splits $need.id by subject in $lang without losing a question',
    async ({ need, lang }) => {
      const expected = common.filter((c) => tasksFor(c).includes(need.id)).map((c) => c.id);
      const page = visit(practicePath('', need.id), { lang });
      await screen.findByRole('heading', { level: 2, name: need[lang] });
      expect(screen.queryByText(areas[commonArea][lang])).toBeNull();
      const links = Array.from(page.container.querySelectorAll('a'), (a) => [
        a.getAttribute('href'),
        a.textContent,
      ]);
      const found = new Set<string>();
      page.unmount();
      for (const s of practiceSubjects) {
        const ids = s.questions.filter((id) => expected.includes(id));
        const row = [subjectPath(s, need.id), s[lang]];
        if (!ids.length) {
          expect(links).not.toContainEqual(row);
          continue;
        }
        expect(links).toContainEqual(row);
        const { container, unmount } = visit(row[0], { lang });
        await screen.findByRole('heading', { level: 2, name: s[lang] });
        expect(shown(container).sort()).toEqual([...ids].sort());
        for (const id of ids) found.add(id);
        unmount();
      }
      expect([...found].sort()).toEqual([...expected].sort());
    },
  );

  it('keeps both the need and the subject around a card', async () => {
    const s = subject('cancer');
    const card = readings.find(
      (c) => s.questions.includes(c.id) && subject('opioids').questions.includes(c.id),
    )!;
    const { container } = visit(practicePath('', card.need));
    fireEvent.click(await screen.findByText(s.fr));
    fireEvent.click(await screen.findByText(visibleText(card.question.fr)));
    expect(await screen.findByText(card.answer.fr)).toBeVisible();
    const crumbs = within(screen.getByRole('navigation', { name: 'Mon parcours' }));
    const need = needs.find((n) => n.id === card.need)!;
    expect(crumbs.getByText(need.fr)).toHaveAttribute('href', practicePath('', need.id));
    expect(crumbs.getByText(s.fr)).toHaveAttribute('href', subjectPath(s, need.id));
    fireEvent.click(container.querySelector('[data-clinical-back]')!);
    expect(await screen.findByRole('heading', { level: 2, name: s.fr })).toBeVisible();
    expect(screen.getByText('Toutes les questions du thème')).toHaveAttribute(
      'href',
      subjectPath(s),
    );
  });

  it('returns to the subject the reader came from when a card has two', async () => {
    const id = 'chronic-pain-cancer-opioid-review';
    for (const s of [subject('opioids'), subject('cancer')]) {
      expect(s.questions).toContain(id);
      const { container, unmount } = visit(subjectPath(s));
      fireEvent.click(await screen.findByText(visibleText(question(id).fr)));
      const crumbs = within(screen.getByRole('navigation', { name: 'Mon parcours' }));
      expect(crumbs.getByText(s.fr).closest('a')).toHaveAttribute('href', subjectPath(s));
      expect(screen.getByText(/Toutes les questions de consultation/)).toHaveAttribute(
        'href',
        subjectPath(s),
      );
      fireEvent.click(container.querySelector('[data-clinical-back]')!);
      expect(await screen.findByRole('heading', { level: 2, name: s.fr })).toBeVisible();
      unmount();
    }
  });

  it('gives a direct card link its subject and keeps older theme links complete', async () => {
    const direct = visit(practicePath(commonArea, 'chronic-pain-knee-exercise'));
    expect(
      (await screen.findByText(subject('osteoarthritis').fr)).closest('a'),
    ).toHaveAttribute('href', subjectPath(subject('osteoarthritis')));
    direct.unmount();
    const { container } = visit(practicePath(commonArea, ''));
    await screen.findByRole('heading', { level: 2, name: areas[commonArea].fr });
    expect(shown(container)).toHaveLength(common.length);
  });

  it.each(['fr', 'en'] as const)('names the subject above each search result in %s', (lang) => {
    const { container } = matches('', lang);
    expect(container).not.toHaveTextContent(areas[commonArea][lang]);
    const row = container.querySelector('[data-question="chronic-pain-opioids-taper"]');
    expect(row).toHaveTextContent(subject('opioids')[lang]);
  });

  it('filters search results by subject and keeps the former theme in older links', () => {
    const ids = (theme: string) => {
      const { container, unmount } = matches(theme);
      const found = shown(container);
      if (theme === 'cancer')
        for (const row of container.querySelectorAll('[data-question]'))
          expect(row).toHaveTextContent(subject('cancer').fr);
      unmount();
      return found;
    };
    const everything = ids(commonArea);
    const cancer = ids('cancer');
    expect(cancer.length).toBeGreaterThan(0);
    expect(new Set(cancer)).toEqual(
      new Set(everything.filter((id) => subject('cancer').questions.includes(id))),
    );
  });

  it('opens a filtered result under the subject the reader chose', () => {
    const id = subject('cancer').questions.find((q) => subject('opioids').questions.includes(q))!;
    expect(subjectOf(id, 'mode=physician&q=x&clinicalTheme=cancer')?.id).toBe('cancer');
    expect(subjectOf(id, 'mode=physician&q=x')?.id).toBe('opioids');
    expect(Object.keys(areas).filter((area) => practiceSubjects.some((s) => s.id === area))).toEqual([]);
  });

  it('rejects an unknown subject or one attached to another theme', async () => {
    for (const path of [
      practicePath(commonArea, '') + '&subject=unknown',
      practicePath('migraine', '') + '&subject=cancer',
    ]) {
      const { unmount } = visit(path);
      expect(await screen.findByText(/Parcours indisponible/)).toBeVisible();
      unmount();
    }
  });

  it('keeps the subject in shared reading links', () => {
    const params = new URLSearchParams(subjectPath(subject('children')).slice(2));
    expect(publicReadingParams(params).get('subject')).toBe('children');
  });
});
