import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../i18n';
import { studyFlags } from '../studyReading';
import { StudyPanel } from '../StudyPanel';
import { fixture } from './studyFixture';
import { studies } from './allStudies';
import fr from '../studyHistory.fr.json';
import en from '../studyHistory.en.json';

vi.unmock('react-i18next');
const references = [
  ['mbr-work-conditioning', '38068539', 'PMC10707228', 'monticoneIncluded'],
  ['mbr-behavioral', '38068539', 'PMC10707228', 'monticoneIncluded'],
  ['mbr-education', '38068539', 'PMC10707228', 'monticoneIncluded'],
  ['adapted-physical-exercise', '38773302', 'PMC11109223', 'monticoneTable1'],
  ['multidisciplinary-treatment', '38773302', 'PMC11109223', 'monticoneTable1'],
  ['active-physical-therapy', '41042338', 'PMC12494532', 'monticoneTable2'],
] as const;

describe('Documentary warning for the retracted Monticone trial', () => {
  const sample = studies.find((s) => s.slug === 'mbr-education')!;
  it.each(references)('requires both review identities for %s', (slug, pmid, pmcid, note) => {
    const results = sample.results.map((pin) => ({ ...pin, pmid, pmcid }));
    const study = { ...sample, slug, results, alerts: [] };
    expect(studyFlags(study)).toMatchObject({ trialNote: note, retracted: false, flagged: true });
    expect(studyFlags({ ...study, slug: 'unrelated' }).trialNote).toBeUndefined();
    for (const change of [{ pmid: 'other' }, { pmcid: 'other' }]) {
      const wrong = [{ ...results[0], ...change }, results[1]];
      expect(studyFlags({ ...study, results: wrong }).trialNote).toBeUndefined();
    }
  });

  it('only assigns the contextual warning to the documented selections', () => {
    const expected = references
      .map(([slug]) => slug)
      .filter((slug) => studies.some((s) => s.slug === slug));
    expect(
      studies
        .filter((s) => studyFlags(s).trialNote)
        .map((s) => s.slug)
        .sort(),
    ).toEqual(expected.sort());
    expect(studies.filter((s) => studyFlags(s).retracted).map((s) => s.slug)).toEqual([
      'chronic-low-back-pain',
    ]);
  });

  const selected = studies.filter((s) => references.some(([slug]) => slug === s.slug));
  for (const lang of ['fr', 'en'] as const) {
    const x = lang === 'fr' ? fr : en;
    it.each(selected)(
      'shows both links in the alert and history of $slug in ' + lang,
      async (study) => {
        const selection = fixture(study).resolve();
        const before = JSON.stringify(study);
        render(
          <I18nextProvider i18n={i18n.cloneInstance({ lng: lang })}>
            <MemoryRouter>
              <StudyPanel selection={selection} />
            </MemoryRouter>
          </I18nextProvider>,
        );
        const notice = x[studyFlags(study).trialNote!];
        const alert = screen.getByText(notice).closest<HTMLElement>('[role="note"]')!;
        const summary = screen.getByText(x.title);
        fireEvent.click(summary);
        const history = summary.closest('details')!;
        await within(history).findByText(notice);
        for (const section of [alert, history]) {
          expect(within(section).getByText(notice)).toBeVisible();
          expect(section.textContent).not.toContain('https://pubmed.');
          expect(section.textContent).not.toContain(x.retraction);
          for (const [label, pmid] of [
            [x.trial, '23328343'],
            [x.withdrawal, '38393296'],
          ]) {
            const links = section.querySelectorAll(
              'a[href="https://pubmed.ncbi.nlm.nih.gov/' + pmid + '/"]',
            );
            expect(links).toHaveLength(1);
            expect(links[0]).toHaveTextContent(label);
            expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer');
          }
        }
        expect(JSON.stringify(study)).toBe(before);
      },
    );
  }
});
