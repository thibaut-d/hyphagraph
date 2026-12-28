import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  clinicalPriority,
  studyPriority,
  defaults,
  ordered,
  readOptions,
  writeOptions,
} from '../questionOrder';
import { discoveryOrigin, searchRouteKey } from '../discoveryLinks';
import { PracticeMatches, PracticeStart } from '../PracticeGuide';
import { ClinicalList } from '../ClinicalList';
import { tasksFor } from '../practiceNav';
import { studyTopics } from '../studyReading';
import clinical from '../clinicalOrder.json';
import studies from '../studyOrder.json';
import { readings } from '../practiceReadings.json';
import documents from '../consultationReadings.json';

const questions = [...readings, ...documents];
const rows = questions.map((c) => ({
  item: c.id,
  title: c.question.fr,
  area: c.area,
  needs: tasksFor(c),
  ...clinicalPriority(c.id),
}));

describe('Physician ranking', () => {
  it('distinguishes a new query from the same search after an immediate filter change', () => {
    const key = (value: string) => searchRouteKey(new URLSearchParams(value));
    const current = key('q=fibromyalgie&mode=physician');
    expect(key('mode=physician&q=fibromyalgie&clinicalLevel=general')).toEqual(current);
    expect(key('clinicalLevel=general&q=fibromyalgie+exercice&mode=physician')).not.toEqual(
      current,
    );
    expect(key('mode=physician&area=fibromyalgia')).not.toEqual(current);
  });
  it('classifies each question and each study once with no obsolete ID', () => {
    const ids = Object.values(clinical).flat(),
      slugs = Object.values(studies).flat();
    expect([...ids].sort()).toEqual(questions.map((c) => c.id).sort());
    expect([...slugs].sort()).toEqual(
      studyTopics()
        .map((s) => s.slug)
        .sort(),
    );
    expect(new Set([...ids, ...slugs]).size).toBe(ids.length + slugs.length);
    expect(studyPriority('maximal-strength').level).toBe('specialist');
    expect(studyPriority('exercise-therapy').level).toBe('general');
    expect(() => clinicalPriority('new-question')).toThrow(/classification/);
  });
  it('ranks common decisions across both original lists without mutating either', () => {
    const input = [...rows].reverse();
    const before = input.slice();
    const list = ordered(input, { ...defaults, theme: 'fibromyalgia' }, 'fr').map((r) => r.item);
    expect(list.slice(0, 2)).toEqual(['consultation-08', 'fibromyalgia-suicidal-thoughts']);
    expect(clinicalPriority('fibromyalgia-suicidal-thoughts').level).toBe('general');
    expect(list.indexOf('consultation-08')).toBeLessThan(list.indexOf('fibromyalgia-exercise'));
    expect(list.indexOf('fibromyalgia-exercise-level')).toBeLessThan(
      list.indexOf('fibromyalgia-exercise-tension'),
    );
    expect(input).toEqual(before);
    expect(ordered(input, { ...defaults, sort: 'specific' }, 'en')[0].level).toBe('specialist');
    expect(
      ordered(rows, { ...defaults, need: 'treat', theme: 'migraine' }, 'fr').map((r) => r.item),
    ).toContain('migraine-consider-prevention');
  });
  it('retains the pelvic safety question in both assessment and referral filters', () => {
    for (const need of ['assess', 'refer']) {
      const results = ordered(rows, { ...defaults, theme: 'pelvic', level: 'general', need }, 'fr');
      expect(results[0].item).toBe('pelvic-urgent-lower-pain');
    }
  });
  it('keeps explicit search intent first, and sorts the chosen label in the selected locale', () => {
    const target = readings.find((c) => c.id === 'fibromyalgia-exercise-tension')!;
    const { container } = render(
      <MemoryRouter>
        <PracticeMatches term={target.question.fr} lang="fr" onChoose={() => {}} />
      </MemoryRouter>,
    );
    expect(container.querySelector('[data-question]')).toHaveAttribute('data-question', target.id);
    const labels = ordered(rows, { ...defaults, sort: 'az' }, 'fr').map((e) => e.title);
    expect(labels).toEqual(
      [...labels].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base', numeric: true })),
    );
  });
  it('preserves independent filters on return and discards unknown values', () => {
    const start = new URLSearchParams('catalog=dos&clinicalSort=az&work=1');
    const chosen = { sort: 'specific', theme: 'back-pain', level: 'focused', need: 'impact' };
    const params = writeOptions(start, 'study', chosen);
    expect(readOptions(params, 'study')).toEqual(chosen);
    expect(discoveryOrigin(params)).toEqual({
      catalog: 'dos',
      clinicalSort: 'az',
      studySort: 'specific',
      studyTheme: 'back-pain',
      studyLevel: 'focused',
      studyNeed: 'impact',
    });
    expect(writeOptions(params, 'study', defaults).toString()).toBe(start.toString());
    expect(
      readOptions(
        new URLSearchParams('studySort=x&studyLevel=y&studyTheme=constructor&studyNeed=foo'),
        'study',
      ),
    ).toEqual(defaults);
  });
  it('keeps changes pending until applied, supports an empty combination and resets in one click', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/?mode=physician&goal=practice']}>
        <ClinicalList lang="fr" items={questions} />
      </MemoryRouter>,
    );
    const count = () => container.querySelectorAll('[data-question]').length;
    const open = () => fireEvent.click(screen.getByRole('button', { name: /Trier et filtrer/ }));
    open();
    fireEvent.change(screen.getByLabelText('Thème'), { target: { value: 'fibromyalgia' } });
    fireEvent.click(screen.getByLabelText('Fermer'));
    expect(count()).toBe(questions.length);
    open();
    const modal = within(screen.getByRole('dialog'));
    expect(modal.getByLabelText('Thème')).toHaveValue('');
    fireEvent.change(modal.getByLabelText('Thème'), { target: { value: 'fibromyalgia' } });
    fireEvent.change(modal.getByLabelText('Niveau de détail'), { target: { value: 'specialist' } });
    fireEvent.change(modal.getByLabelText('Besoin en consultation'), {
      target: { value: 'assess' },
    });
    fireEvent.click(modal.getByRole('button', { name: 'Afficher (0)' }));
    expect(count()).toBe(0);
    expect(screen.getByText(/Aucun résultat/)).toBeVisible();
    fireEvent.click(screen.getByText('Réinitialiser'));
    expect(count()).toBe(questions.length);
  });
  it('keeps the home entry compact and provides a link to the complete clinical list', () => {
    const { container } = render(
      <MemoryRouter>
        <PracticeStart lang="en" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /All questions/ })).toHaveAttribute(
      'href',
      '/?mode=physician&goal=practice',
    );
    expect(container.querySelectorAll('[data-question]')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Sort and filter' })).toBeVisible();
  });
});
