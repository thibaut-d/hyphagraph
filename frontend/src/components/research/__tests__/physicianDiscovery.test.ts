import { describe, expect, it } from 'vitest';
import type { CareEntry, PhysicianExample } from '../../../api/physicianExamples';
import { matchingExercises, matchingStudies } from '../physicianDiscovery';
import { studyTopics } from '../studyReading';
import { studySubject } from '../studySubject';

const slugs = (query: string) => matchingStudies(query, []).map((s) => s.slug);

describe('public physician discovery', () => {
  it('finds every question by its complete population and subject heading in both languages', () => {
    for (const { slug } of studyTopics()) {
      for (const lang of ['fr', 'en']) {
        expect(slugs(studySubject(slug, lang)!), slug).toContain(slug);
      }
    }
  });
  it('preserves search order and distinguishes the populations of similar symptoms', () => {
    expect(slugs('atogepant')).toEqual([
      'migraine',
      'atogepant',
      'nausea',
      'constipation',
      'fatigue',
      'treatment-related-adverse-events',
      'urinary-tract-infection',
      'nasopharyngitis',
      'upper-respiratory-tract-infection',
    ]);
    expect(slugs('fatigue migraine')).toEqual(['fatigue']);
    expect(slugs('fatigue chronique')).not.toContain('fatigue');
    expect(slugs('TCC anxiete')).toEqual(['anxiety']);
    expect(slugs('TCC symptômes dépressifs')).toEqual(['cognitive-behavioural-therapy']);
    expect(slugs('stimulation magnétique')).toEqual([
      'pain',
      'repetitive-transcranial-magnetic-stimulation',
      'fibromyalgia-impact-questionnaire',
      'pain-interference',
      'mcgill-pain-questionnaire',
      'tender-points',
      'peripheral-magnetic-stimulation',
    ]);
    expect(slugs('BASFI')).toContain('axial-spondyloarthritis');
    expect(slugs('BASFI')).toContain('basfi');
  });
  it.each([
    ['SII TMF', 'fecal-microbiota-transplantation'],
    ['ATM sexe', 'sex'],
    ['TMD prognosis', 'sex'],
    ['SII placebo Rome I', 'placebo-response'],
    ['IBS herbal placebo', 'placebo-response'],
    ['SII prévalence', 'general-population'],
    ['IBS population prevalence', 'general-population'],
    ['IBS gluten-free', 'gluten-free-diet'],
    ['ATM gouttières occlusales', 'occlusal-splints'],
    ['kiné axSpA', 'physical-therapy'],
    ['erenumab repondeurs', 'migraine-treatment-response'],
    ['migraine crise erenumab', 'acute-migraine-specific-medication-days'],
    ['rTMS dépression', 'repetitive-transcranial-magnetic-stimulation'],
    ['fibromyalgia depressive symptoms', 'repetitive-transcranial-magnetic-stimulation'],
    ['galcanezumab injection', 'galcanezumab'],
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
    ['HTA grossesse', 'hypertensive-disorders-of-pregnancy'],
    ['IBS rs4680', 'comt-rs4680'],
    ['TENS CLBP endurance', 'trunk-flexor-endurance'],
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
      'acupoint-application',
      'nih-cpsi-quality-of-life-subscore',
      'international-prostate-symptom-score',
      'nih-cpsi-pain-subscore',
      'nih-cpsi-urinary-subscore',
      'acupuncture-plus-moxibustion',
      'manual-acupuncture',
      'warm-acupuncture',
      'electroacupuncture',
      'manual-acupuncture-plus-chinese-herbal-medicine',
      'electroacupuncture-plus-western-medicine',
      'electroacupuncture-plus-chinese-herbal-medicine',
      'heat-sensitive-moxibustion',
      'long-needle-acupuncture',
      'thumb-tack-needle',
      'acupuncture-or-moxibustion',
      'well-being',
      'function',
      'sham-acupuncture',
      'dropout-rate',
      'analgesic-use',
      'acupuncture-based-combined-therapy',
      'diarrhea-predominant-irritable-bowel-syndrome',
      'japanese-style-acupuncture',
      'combined-acupuncture-and-moxibustion',
      'acupuncture-related-therapies',
      'acupuncture-plus-massage',
      'acupuncture-with-chinese-herbal-medicine',
      'chronic-neck-pain',
      'simple-needling-therapy',
    ]);
    expect(slugs('acupuncture fibromyalgie')).toEqual([
      'fibromyalgia',
      'well-being',
      'acupuncture-plus-massage',
    ]);
  });
  it('finds further selections by slug, question and suggestion UUID without a favourites list', () => {
    const extra = {
      ...studyTopics()[0],
      entity: 'fixture',
      slug: 'additional-topic',
      question: { fr: 'Essai supplémentaire', en: 'Extra paper' },
    };
    studyTopics().push(extra);
    try {
      expect(slugs('additional topic')).toEqual([extra.slug]);
      for (const study of studyTopics()) {
        expect(slugs(study.question.fr)).toContain(study.slug);
        expect(slugs(study.question.en)).toContain(study.slug);
        expect(matchingStudies('unknown synonym', [study.entity])).toEqual(
          studyTopics().filter((item) => item.entity === study.entity),
        );
      }
    } finally {
      studyTopics().pop();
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
