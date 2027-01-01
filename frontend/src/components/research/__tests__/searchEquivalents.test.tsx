import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PracticeMatches } from '../PracticeGuide';
import table from '../searchEquivalents.json';
import { normal, withEquivalents } from '../searchEquivalents';

type Lang = 'fr' | 'en';
function search(term: string, lang: Lang = 'fr') {
  const { container, unmount } = render(
    <MemoryRouter initialEntries={['/?mode=physician']}>
      <PracticeMatches term={term} lang={lang} onChoose={() => {}} />
    </MemoryRouter>,
  );
  const ids = Array.from(container.querySelectorAll('[data-question]'), (el) => el.getAttribute('data-question'));
  const note = container.querySelector('[data-search-equivalents]')?.textContent?.replace(/\u00a0/g, ' ') ?? '';
  unmount();
  return { ids, note };
}

describe('Search equivalents', () => {
  it.each(table.flatMap((e) =>
    (['fr', 'en'] as const).filter((l) => !('lang' in e) || e.lang === l).map((l) => [e.search[l], l] as const),
  ))('leads to at least one question for %s in %s', (target, lang) => {
    expect(search(target, lang).ids.length).toBeGreaterThan(0);
  });

  it('lists each term once and never rewrites a target', () => {
    const terms = table.flatMap((e) => e.terms.map(normal));
    expect(new Set(terms).size).toBe(terms.length);
    for (const e of table)
      for (const lang of ['fr', 'en'] as const) expect(withEquivalents(e.search[lang], lang)).toBeNull();
  });

  it.each([
    ['Doliprane arthrose', 'chronic-pain-knee-paracetamol'],
    ['dyspareunie', 'pelvic-sexual-pain'],
    ['PTH', 'chronic-pain-joint-replacement'],
    ['Lyrica sciatique', 'back-pain-sciatica-gabapentinoids'],
    ['natation fibromyalgie', 'fibromyalgia-exercise-water'],
    ['Effexor fibromyalgie', 'fibromyalgia-antidepressant-switch'],
    ['omalgie', 'chronic-pain-shoulder-rehab'],
    ['Voltarène genou', 'chronic-pain-knee-nsaids'],
    ['lombosciatique', 'back-pain-sciatica-first-days'],
  ])('finds the question for %s', (term, id) => {
    expect(search(term).ids).toContain(id);
  });

  it.each([
    ['BPI', 'fr', 'consultation-07'],
    ['BPI', 'en', 'consultation-07'],
    ['réduire les opioïdes', 'fr', 'chronic-pain-opioids-taper'],
    ['baisser l’opioïde', 'fr', 'chronic-pain-opioids-taper'],
    ['reduce opioids', 'en', 'chronic-pain-opioids-taper'],
    ['non médicamenteux', 'fr', 'chronic-pain-care-plan'],
    ['non-pharmacological', 'en', 'chronic-pain-care-plan'],
  ] as const)('finds the visitor’s words %s in %s', (term, lang, id) => {
    const { ids } = search(term, lang);
    expect(ids.slice(0, 2)).toContain(id);
  });

  it('matches both genders of “non médicamenteux” with a condition', () => {
    const masculine = search('non médicamenteux fibromyalgie').ids;
    expect(masculine).toContain('fibromyalgia-unproven-therapy');
    expect(search('non médicamenteuse fibromyalgie').ids).toEqual(masculine);
  });

  it('says that no question covers diagnostic delay itself', () => {
    const { ids, note } = search('errance diagnostique');
    expect(ids).toContain('consultation-09');
    expect(note).toBe(
      '« errance diagnostique », recherché aussi plus largement comme « diagnostic incertain »',
    );
  });

  it('names the equivalence and says when it is broader', () => {
    expect(search('LYRICA').note).toBe('« Lyrica », recherché aussi comme « prégabaline »');
    expect(search('Valium').note).toBe('« Valium », recherché aussi plus largement comme « benzodiazépine »');
    expect(search('TMJ', 'en').note).toBe('“TMJ”, also searched as “jaw”');
    expect(search('prégabaline').note).toBe('');
  });

  it('keeps the other words of the query', () => {
    expect(withEquivalents('Epitomax hors grossesse 14 ans', 'fr')?.query).toBe('topiramate hors grossesse 14 ans');
    expect(search('Doliprane arthrose pédiatrie').ids).toEqual([]);
  });

  it('matches whole words and the reading language only', () => {
    expect(withEquivalents('morphinomimetique camera', 'fr')).toBeNull();
    expect(withEquivalents('CAM', 'en')).toBeNull();
  });

  it('keeps the questions already found by the typed words', () => {
    expect(search('Neurontin').ids).toEqual(expect.arrayContaining([
      'chronic-pain-cancer-neuropathy-alternatives', 'fibromyalgia-gabapentinoid-choice',
    ]));
  });
});
