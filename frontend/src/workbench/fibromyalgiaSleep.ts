import type { DossierArticle, DossierGroup } from './model';
import { fibromyalgiaGuidelineUrl, has, pathakReview } from './fibromyalgiaSources';
import { amitriptyline, pregabalin, medicineForGoal } from './fibromyalgiaMedicines';

type Reading = DossierArticle['readings'][number];

function sleepReview(figure: string, text: string, note: string): Reading {
  return {
    ...pathakReview,
    text,
    note,
    citation: pathakReview.citation + ' · Fig. ' + figure,
  };
}

export const sleepGoal: DossierGroup = {
  question: 'fmSleep',
  presentation: {
    intro: 'fmSleepSummary',
    assessment: {
      label: 'fmSleepQuestion',
      readings: [
        { ...has(22, 'R.55', 'fmSleepHas'), note: 'sleepAdditional' },
        { ...has(22, 'R.56', 'sleepHypnotics'), heading: 'sleepHypnoticsHeading' },
        has(24, 'R.61–65', 'rxIntro'),
      ],
    },
    choose: 'optChoose',
    scope: { label: 'sleepScope', url: fibromyalgiaGuidelineUrl(22), language: 'fr' },
    comparison: 'sleepCompare',
    caution: 'sleepCaution',
    action: 'optPair',
    back: 'sleepBack',
    criteria: [
      ['when', 'optWhen'],
      ['benefit', 'sleepOutcome'],
      ['practical', 'optBurden'],
      ['limit', 'optSafety'],
    ],
    followUp: {
      heading: 'sleepFollow',
      text: 'sleepMeasures',
      note: 'sleepDiary',
      citation: 'McCrae et al. · SPIN · 2019',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6424087/',
      language: 'en',
    },
  },
  options: [
    {
      category: 'optNonDrug',
      name: 'sleepCbt',
      shortName: 'sleepCbt',
      context: 'sleepCbtContext',
      question: 'sleepCbt',
      summary: 'sleepCbtIntro',
      when: 'sleepCbtWhen',
      benefit: 'sleepCbtBenefit',
      access: 'sleepCbtAccess',
      limit: 'sleepCbtLimit',
      readings: [
        sleepReview('4', 'fmSleepReview', 'fmSleepLimit'),
        {
          heading: 'sleepDigital',
          text: 'sleepDigitalStudy',
          citation: 'Kelleher et al. · PMID 43164652',
          url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13854298/',
          language: 'en',
        },
        {
          heading: 'sleepCbtSafety',
          text: 'sleepCbtEffects',
          citation: 'Edinger et al. · AASM · 2021',
          url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7853211/',
          language: 'en',
        },
      ],
    },
    {
      category: 'optNonDrug',
      name: 'sleepPool',
      shortName: 'sleepPool',
      context: 'sleepPoolContext',
      question: 'sleepPool',
      summary: 'sleepPoolWhen',
      when: 'sleepPoolWhen',
      benefit: 'sleepPoolBenefit',
      access: 'sleepPoolAccess',
      limit: 'sleepPoolLimit',
      readings: [
        {
          heading: 'sleepNetwork',
          text: 'sleepPoolStudy',
          note: 'sleepPoolUncertainty',
          citation: 'Hudson et al. · 2025',
          url: 'https://pubmed.ncbi.nlm.nih.gov/39930945/',
          language: 'en',
        },
        has(17, 'R.35', 'sleepPoolHas'),
      ],
    },
    medicineForGoal(amitriptyline, {
      category: 'sleepDrug',
      context: 'rxAmiContext',
      when: 'sleepAmiWhen',
      benefit: 'sleepAmiBenefit',
      evidence: [sleepReview('3B', 'sleepAmiStudy', 'sleepAmiLimit')],
    }),
    medicineForGoal(pregabalin, {
      category: 'sleepDrug',
      context: 'sleepPreContext',
      when: 'sleepPreWhen',
      benefit: 'sleepPreBenefit',
      evidence: [sleepReview('3A', 'sleepPreStudy', 'sleepPreLimit')],
    }),
  ],
};
