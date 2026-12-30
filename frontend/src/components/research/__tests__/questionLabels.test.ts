import { describe, expect, it } from 'vitest';
import { studyTopics } from './allStudies';
import { fixture } from './studyFixture';
import { questionLabels } from '../questionLabels';

function results(slug: string) {
  const selection = fixture(studyTopics().find((topic) => topic.slug === slug)!).resolve();
  if (!selection || selection.stale) throw new Error(slug);
  return selection.results;
}

describe('Question graph source controls', () => {
  it('keeps already distinct sources concise', () => {
    expect(questionLabels(results('fibromyalgia'), 'fr', 'vs')).toEqual([]);
  });
  it('uses the recorded outcome, comparator or locator when two labels coincide', () => {
    expect(questionLabels(results('migraine'), 'fr', 'vs')).toEqual(['Constipation', 'Nausées']);
    expect(questionLabels(results('ankylosing-spondylitis'), 'fr', 'vs')[1]).toBe(
      'vs Exercices à domicile',
    );
    expect(questionLabels(results('basmi'), 'fr', 'vs')[0]).toBe('1 · Tableau 1 · BASMI · ligne 6');
  });
  it.each(['fr', 'en'] as const)('makes both real branches identifiable in %s', (lang) => {
    for (const topic of studyTopics()) {
      const rows = topic.results.every((pin) => pin.anchorOrigin === 'publication_passage')
        ? topic.results.map((pin) => ({ pin }))
        : results(topic.slug);
      const labels = questionLabels(rows, lang, 'vs');
      const names = rows.map(({ pin }, index) =>
        [labels[index], pin.pmid, pin.timeframe[lang]].join(' '),
      );
      expect(new Set(names).size, topic.slug).toBe(2);
    }
  });
});
