import { describe, expect, it } from 'vitest';
import en from '../../i18n/workbench/en.json';
import fr from '../../i18n/workbench/fr.json';
import { jin2026 } from '../cardVersions';
import { mockWorkbench } from '../fixtures';
import {
  comparisonAnswers,
  dossierSearch,
  matchesIncoming,
  questionSearch,
} from '../questionSearch';
import { fibromyalgiaDossier as dossier } from '../fibromyalgiaDossier';

const french = (key: string) => fr[key as keyof typeof fr];
const english = (key: string) => en[key as keyof typeof en];

describe('Workbench search from Home', () => {
  it('surfaces the authored answer only for a complete query in the current language', () => {
    const pack = dossier.comparison!;
    for (const term of [
      'biopsie',
      'fibromyalgie biopsie',
      'biopsie cutanee',
      'Biopsie cutanée et fibromyalgie ?',
    ]) {
      expect(comparisonAnswers(pack, term, french)).toEqual([pack.pairs[0]]);
    }
    for (const term of ['biopsy', 'skin biopsy', 'small fiber biopsy', 'biopsy fibromyalgia']) {
      expect(comparisonAnswers(pack, term, english)).toEqual([pack.pairs[0]]);
    }
    for (const term of [
      '',
      'biop',
      'fibromyalgie',
      'biopsie salivaire',
      'biopsie Sjögren',
      'biopsy',
      'R17',
    ]) {
      expect(comparisonAnswers(pack, term, french)).toEqual([]);
    }
  });
  it('finds four direct destinations, normalizes aliases and keeps unpublished links out of search', () => {
    const titles = (term: string, t = french) =>
      dossierSearch(dossier, term, t).map((item) => item.title);
    expect(titles('')).toEqual(['fmTitle', 'lookupBurning', 'lookupIV', 'lookupAssociated']);
    expect(titles('brulures pieds')).toEqual(['lookupBurning']);
    expect(titles('immunoglobulines IV')).toEqual(['lookupIV']);
    expect(titles('IVIg', english)).toEqual(['lookupIV']);
    expect(titles('fibromyalgie')).toEqual(['fmTitle']);
    expect(titles('maladies liées NPF')).toEqual(['lookupAssociated']);
    expect(titles('small fiber neuropathy', english)[0]).toBe('dgFibres');
    expect(titles('sjogren')).toEqual(['sfnSjo']);
    expect(titles('maladie coeliaque')).toEqual([]);
    expect(titles('???')).toEqual([]);
    expect(titles('R17')).toEqual([]);
    for (const t of [french, english]) {
      for (const row of dossier.access ?? []) {
        if (row.title !== 'sfnCeliac') expect(titles(t(row.title), t)).toContain(row.title);
      }
    }
  });
  it('accepts multiple words across the topic and a single citation in either language', async () => {
    const corpus = await mockWorkbench.load();
    for (const phrase of [
      'acupuncture fibromyalgie',
      'fibromyalgie acupuncture',
      "l'acupuncture",
      'HAS acupuncture',
      'R 106',
      'R.106',
      'R106',
      'ACUPUNCTURE autorite',
    ]) {
      expect(
        questionSearch(corpus, phrase, french).matches.map((q) => q.key),
        phrase,
      ).toEqual(['acupuncture']);
    }
    expect(questionSearch(corpus, 'acupuncture fibromyalgia', english).matches[0].key).toBe(
      'acupuncture',
    );
    expect(questionSearch(corpus, '  ', english).matches).toHaveLength(corpus.questions.length);
    expect(questionSearch(corpus, '???', french).matches).toHaveLength(0);
  });

  it('preserves exact identifiers and limits a result shortcut to one source', async () => {
    const corpus = await mockWorkbench.load();
    expect(questionSearch(corpus, ' c1 ', french).exactId?.key).not.toBe('acupuncture');
    expect(questionSearch(corpus, 'ac2', french).exactId?.key).toBe('acupuncture');
    for (const t of [french, english]) {
      expect(questionSearch(corpus, 'Zhang 2019', t).focus).toBe('AC2');
      expect(questionSearch(corpus, 'fatigue acupuncture', t).focus).toBe('AC4');
      expect(questionSearch(corpus, 'acupuncture', t).focus).toBeUndefined();
      for (const phrase of ['Zhang 2024', 'Zhang fatigue', 'AC4 Zhang', 'HAS 2019 acupuncture']) {
        expect(questionSearch(corpus, phrase, t).matches, phrase).toHaveLength(0);
      }
    }
  });

  it('keeps new submissions outside the current scientific results', async () => {
    const corpus = await mockWorkbench.load();
    for (const phrase of ['Jin 2026', '41919066', 'Acupuncture Jin']) {
      expect(questionSearch(corpus, phrase, french).matches).toHaveLength(0);
      expect(matchesIncoming(phrase, jin2026.source, french)).toBe(true);
    }
    expect(matchesIncoming('Jin 2024', jin2026.source, french)).toBe(false);
  });
});
