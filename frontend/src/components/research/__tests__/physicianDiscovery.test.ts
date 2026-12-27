import { describe, expect, it } from 'vitest';
import type { CareEntry, PhysicianExample } from '../../../api/physicianExamples';
import selections from '../studySelections.json';
import { matchingExercises, matchingStudies } from '../physicianDiscovery';

const slugs = (query: string) => matchingStudies(query, []).map((s) => s.slug);

describe('public physician discovery', () => {
  it.each([
    ['fibromyalgie', 'fibromyalgia'],
    ['stimulation magnetique', 'pain'],
    ['endometriose', 'endometriosis'],
    ['SII', 'irritable-bowel-syndrome'],
    ['IBS', 'irritable-bowel-syndrome'],
    ['spondylarthrite', 'ankylosing-spondylitis'],
    ['lombalgie', 'chronic-low-back-pain'],
    ['traiter le mal de dos', 'chronic-low-back-pain'],
    ['low back pain', 'chronic-low-back-pain'],
    ['migraine', 'migraine'],
    ['limitations fonctionnelles', 'disability'],
    ['TENS', 'disability'],
    ['ouverture buccale', 'maximum-mouth-opening'],
    ['mouth opening', 'maximum-mouth-opening'],
    ['secukinumab', 'adverse-events'],
    ['effets indésirables sécukinumab', 'adverse-events'],
    ['FIQ', 'exercise-therapy'],
    ['exercice thérapeutique', 'exercise-therapy'],
    ['SII FODMAP', 'quality-of-life'],
    ['antidépresseurs SII', 'ibs-global-symptoms'],
    ['lombalgie chronique non spécifique', 'chronic-non-specific-low-back-pain'],
    ['spondyloarthrite axiale', 'axial-spondyloarthritis'],
    ['biofeedback', 'depression'],
    ['acupuncture endométriose', 'acupuncture'],
    ['migraine chronique', 'chronic-migraine'],
    ['fatigue chronique', 'myalgic-encephalomyelitis-chronic-fatigue-syndrome'],
    ['EM/SFC', 'myalgic-encephalomyelitis-chronic-fatigue-syndrome'],
    ['prostatite chronique', 'chronic-prostatitis-chronic-pelvic-pain-syndrome'],
    ['SDRC', 'complex-regional-pain-syndrome'],
    ['atogepant', 'migraine'],
    ['troubles temporomandibulaires', 'temporomandibular-disorder'],
    ['gouttières', 'temporomandibular-disorder'],
  ])('links %s to the pinned question for %s', (query, slug) => {
    expect(slugs(query)).toContain(slug);
  });

  it('lists the questions about acupuncture as separate readings', () => {
    expect(slugs('acupuncture')).toEqual([
      'fibromyalgia',
      'chronic-prostatitis-chronic-pelvic-pain-syndrome',
      'acupuncture',
    ]);
    expect(slugs('acupuncture fibromyalgie')).toEqual(['fibromyalgia']);
  });
  it('finds further selections by slug, question and suggestion UUID without a favourites list', () => {
    const extra = {
      ...selections.topics[0],
      entity: 'fixture',
      slug: 'additional-topic',
      question: { fr: 'Essai supplémentaire', en: 'Extra paper' },
    };
    selections.topics.push(extra);
    try {
      expect(slugs('additional topic')).toEqual([extra.slug]);
      for (const study of selections.topics) {
        expect(slugs(study.question.fr)).toContain(study.slug);
        expect(matchingStudies('unknown synonym', [study.entity])).toEqual([study]);
      }
    } finally {
      selections.topics.pop();
    }
  });

  it('does not silently widen a different or unrecognised query', () => {
    expect(slugs('migraine chronique')).not.toContain('migraine');
    expect(slugs('SII schmilblick')).toEqual([]);
    expect(slugs('')).toEqual([]);
  });

  const cards = (['diagnosis', 'treatment', 'referral', 'followup'] as CareEntry[]).map(
    (entry): PhysicianExample => ({
      entry,
      origin: 'ai_draft',
      revision: 'test',
      context: { fr: 'Fibromyalgie', en: 'Fibromyalgia' },
      question: { fr: 'Quel suivi ?', en: 'Follow-up?' },
      branches: [],
    }),
  );
  it.each([
    ['diagnostiquer', 'diagnosis'],
    ['traiter', 'treatment'],
    ['orienter', 'referral'],
    ['suivi de la fibromyalgie', 'followup'],
    ['follow-up', 'followup'],
    ['referral', 'referral'],
  ])('filters by task for %s, even if another question mentions the word', (query, entry) => {
    expect(matchingExercises(query, cards).map((c) => c.entry)).toEqual([entry]);
  });
  it('keeps the complete navigation when cleared', () => {
    expect(matchingExercises('', cards)).toEqual(cards);
    expect(matchingExercises('orienter schmilblick', cards)).toEqual([]);
  });
});
