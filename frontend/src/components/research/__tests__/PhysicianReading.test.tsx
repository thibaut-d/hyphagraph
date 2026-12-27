import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../i18n';
import { fixture } from './studyFixture';
import { studies } from './allStudies';
import { StudyPanel } from '../StudyPanel';
import { physicianExplanation, comparisonText } from '../physicianReading';
import { routes, facetNames } from '../discovery';
import { matchingStudies } from '../physicianDiscovery';
import { studyFlags } from '../studyReading';
import prompts from '../physicianFacets.json';
import notes from '../physicianReadings.json';
import fr from '../studyHistory.fr.json';
import en from '../studyHistory.en.json';

vi.unmock('react-i18next');

const strength = studies.find((s) => s.slug === 'maximal-strength')!;

describe('Consultation questions and supporting study measures', () => {
  it('pins each explanation to its compilation and covers the starting questions without interpreting the retraction', () => {
    const keys = new Set(routes.flatMap((group) => group.slugs));
    expect(Object.keys(prompts).sort()).toEqual(Object.keys(facetNames).sort());
    for (const study of studies) {
      const reading = physicianExplanation(study.slug);
      if (studyFlags(study).retracted) {
        expect(reading).toBeUndefined();
        continue;
      }
      if (keys.has(study.slug)) expect(reading, study.slug).toBeDefined();
      if (!reading) continue;
      expect(reading.compilation).toBe(study.compilation.outputSha256);
      expect(reading.version).toMatch(/^[a-f0-9]{64}$/);
      for (const lang of ['fr', 'en'] as const) {
        expect(reading.question[lang], study.slug).toMatch(/\?$/);
        expect(reading.answer[lang].length).toBeGreaterThan(35);
        expect(reading.limits[lang].trim()).toBeTruthy();
      }
    }
  });

  it('uses the original classification, endpoint, time and comparator together for every shorthand pair', () => {
    const pairs = studies.filter((s) => s.answer.fr.includes('—'));
    expect(pairs.length).toBeGreaterThanOrEqual(260);
    for (const study of pairs)
      for (const lang of ['fr', 'en'] as const) {
        const text = comparisonText(study, lang)!;
        expect(text, study.slug).toHaveLength(2);
        text.forEach(({ label, explanation, pin }, i) => {
          expect(pin).toBe(study.results[i]);
          expect(study.answer[lang]).toContain(label);
          expect(explanation.length).toBeGreaterThan(25);
        });
      }
  });

  it('keeps additional clinical vocabulary out of the research search', () => {
    const term = notes.readings['maximal-strength'].question.fr;
    expect(matchingStudies(term, [], true).map((s) => s.slug)).toContain(strength.slug);
    expect(matchingStudies(term, [])).not.toContainEqual(
      expect.objectContaining({ slug: strength.slug }),
    );
  });

  it.each(['fr', 'en'] as const)(
    'explains the two different tests and preserves the original and the graph in %s',
    async (lang) => {
      const local = i18n.cloneInstance();
      await local.changeLanguage(lang);
      const selection = fixture(strength).resolve('mode=physician');
      const note = notes.readings['maximal-strength'];
      const view = (physician: boolean) => (
        <I18nextProvider i18n={local}>
          <MemoryRouter initialEntries={['/?mode=physician&topic=maximal-strength']}>
            <StudyPanel selection={selection} physician={physician} />
          </MemoryRouter>
        </I18nextProvider>
      );
      const { container, rerender } = render(view(true));
      expect(screen.getByText(note.question[lang])).toBeVisible();
      expect(screen.queryByText(strength.answer[lang])).toBeNull();
      const explanation = container.querySelector('[data-physician-reading]')!;
      expect(explanation).toHaveTextContent(lang === 'fr' ? '16 à 21 semaines' : '16 to 21 weeks');
      expect(explanation).toHaveTextContent(lang === 'fr' ? 'étirements' : 'stretching');
      expect(explanation).toHaveTextContent(lang === 'fr' ? 'escaliers' : 'stairs');
      expect(explanation.querySelector('a')).toHaveAttribute(
        'href',
        '/?mode=physician&topic=resistance-exercise',
      );
      fireEvent.click(screen.getByText((lang === 'fr' ? fr : en).title));
      expect(await screen.findByText(strength.answer[lang])).toBeVisible();
      expect(container.querySelector('[data-physician-version]')).toHaveAttribute(
        'data-physician-version',
        note.version,
      );
      rerender(view(false));
      expect(container.querySelector('[data-physician-reading]')).toBeNull();
      expect(screen.getAllByText(strength.answer[lang])[0]).toBeVisible();
    },
  );

  it('does not show an explanation when readings are stale', () => {
    const { container } = render(
      <MemoryRouter>
        <StudyPanel selection={{ stale: true, verificationFailed: true }} physician />
      </MemoryRouter>,
    );
    expect(container.querySelector('[data-physician-reading]')).toBeNull();
    expect(screen.queryByText(notes.readings['maximal-strength'].question.en)).toBeNull();
  });
});
