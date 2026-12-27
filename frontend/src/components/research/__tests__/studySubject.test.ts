import { describe, expect, it } from 'vitest';
import { studyTopics } from '../studyReading';
import { studySubject } from '../studySubject';

describe('Shared catalogue headings', () => {
  it('covers every study, even when entity search returns no matching label', () => {
    for (const study of studyTopics()) {
      for (const language of ['fr', 'en']) {
        expect(studySubject(study.slug, language), study.slug).toBeTruthy();
      }
    }
  });

  it.each(['fr', 'en'] as const)('distinguishes catalogue entries in %s', (lang) => {
    const headings = new Map<string, string>();
    const questions = new Map<string, string>();
    function check(seen: Map<string, string>, text: string, slug: string) {
      const key = text
        .normalize('NFD')
        .toLowerCase()
        .replace(/\p{M}/gu, '')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
      expect(seen.get(key), slug + ' · ' + text).toBeUndefined();
      seen.set(key, slug);
    }
    for (const { slug, question } of studyTopics()) {
      check(headings, studySubject(slug, lang)!, slug);
      check(questions, question[lang], slug);
    }
  });

  it.each([
    ['fibromyalgia', 'Fibromyalgie', 'Fibromyalgia'],
    [
      'chronic-prostatitis-chronic-pelvic-pain-syndrome',
      'Douleur pelvienne chronique chez l’homme',
      'Chronic pelvic pain in men',
    ],
    ['acupuncture', 'Endométriose · Acupuncture', 'Endometriosis · Acupuncture'],
  ])('identifies the population of the acupuncture question for %s', (slug, fr, en) => {
    expect(studySubject(slug, 'fr')).toBe(fr);
    expect(studySubject(slug, 'en')).toBe(en);
  });

  it('never infers a population from an unknown slug', () => {
    expect(studySubject('other-acupuncture-question', 'fr')).toBeUndefined();
  });

  it.each([
    ['sex', /temporo-?mandibulaires/i, /temporomandibular disorders/i],
    [
      'placebo-response',
      /intestin irritable.*placebo.*phytothérapie/i,
      /(?:irritable bowel syndrome|IBS).*placebo.*herbal/i,
    ],
    [
      'general-population',
      /intestin irritable.*prévalence/i,
      /(?:irritable bowel syndrome|IBS).*prevalence/i,
    ],
  ] as const)('keeps the study context in headings and questions about %s', (slug, fr, en) => {
    const entry = studyTopics().find((item) => item.slug === slug)!;
    for (const [lang, context] of [
      ['fr', fr],
      ['en', en],
    ] as const) {
      expect(studySubject(slug, lang)).toMatch(context);
      expect(entry.question[lang]).toMatch(context);
    }
  });
});
