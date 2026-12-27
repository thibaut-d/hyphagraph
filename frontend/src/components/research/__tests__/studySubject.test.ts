import { describe, expect, it } from 'vitest';
import { studyTopics } from '../studyReading';
import { studySubject } from '../studySubject';

describe('Physician search headings', () => {
  it('covers every study, even when entity search returns no matching label', () => {
    for (const study of studyTopics()) {
      for (const language of ['fr', 'en']) {
        expect(studySubject(study.slug, language), study.slug).toBeTruthy();
      }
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
});
