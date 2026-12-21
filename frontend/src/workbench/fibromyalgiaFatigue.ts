import type { DossierGroup } from './model';
import { fibromyalgiaGuidelineUrl, has } from './fibromyalgiaSources';
import { duloxetine, medicineForGoal, pregabalin } from './fibromyalgiaMedicines';

export const fatigueGoal: DossierGroup = {
  question: 'fmFatigue',
  presentation: {
    intro: 'fmFatigueIntro',
    assessment: {
      label: 'fmFatigueAssessment',
      readings: [
        { ...has(9, 'R.8', 'fmFatigueOther'), heading: 'fmFatigueOtherHeading' },
        { ...has(22, 'R.55', 'fmSleepHas'), heading: 'fmFatigueSleep' },
        { ...has(24, 'R.61–65', 'rxIntro'), heading: 'fmFatigueRx' },
      ],
    },
    choose: 'optChoose',
    scope: { label: 'fmFatigueScope', url: fibromyalgiaGuidelineUrl(24), language: 'fr' },
    comparison: 'fmFatigueCompare',
    caution: 'fmFatigueCaution',
    action: 'optPair',
    back: 'fmFatigueBack',
    criteria: [
      ['when', 'optWhen'],
      ['benefit', 'fmFatigueOutcome'],
      ['practical', 'optBurden'],
      ['limit', 'optSafety'],
    ],
    followUp: {
      ...has(44, 'Ann. 6', 'fmFatigueFollowUp'),
      heading: 'fmFatigueFollowHeading',
    },
  },
  options: [
    {
      category: 'optNonDrug',
      name: 'fmFatigueTraining',
      shortName: 'fmFatigueTraining',
      context: 'fmFatigueTrainingContext',
      question: 'fmFatigueTrainingTitle',
      summary: 'fmFatigueTrainingWhen',
      when: 'fmFatigueTrainingWhen',
      benefit: 'fmFatigueTrainingBenefit',
      access: 'fmFatigueTrainingAccess',
      limit: 'fmFatigueTrainingLimit',
      readings: [
        {
          heading: 'fmFatigueReview',
          text: 'fmFatigueTrainingStudy',
          note: 'fmFatigueTrainingNote',
          citation: 'Vilarino et al. · 2023',
          url: 'https://pubmed.ncbi.nlm.nih.gov/36326999/',
          language: 'en',
        },
        {
          heading: 'fmFatigueTrial',
          text: 'fmFatigueTrainingTrial',
          note: 'fmFatigueTrainingTrialLimit',
          citation: 'Ericsson et al. · 2016 · Tab. 1',
          url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4967304/',
          language: 'en',
        },
        has(16, 'R.31', 'fmFatigueTrainingHas'),
        { ...has(44, 'Ann. 6', 'fmFatigueFollowUp'), heading: 'fmFatigueFollowHeading' },
      ],
    },
    {
      category: 'optNonDrug',
      name: 'fmFatigueCbt',
      shortName: 'fmFatigueCbt',
      context: 'fmFatigueCbtContext',
      question: 'fmFatigueCbtTitle',
      summary: 'fmFatigueCbtWhen',
      when: 'fmFatigueCbtWhen',
      benefit: 'fmFatigueCbtBenefit',
      access: 'fmFatigueCbtAccess',
      limit: 'fmFatigueCbtLimit',
      readings: [
        {
          heading: 'fmFatigueReview',
          text: 'fmFatigueCbtStudy',
          note: 'fmFatigueCbtNote',
          citation: 'Bernardy et al. · 2018',
          url: 'https://pubmed.ncbi.nlm.nih.gov/28984402/',
          language: 'en',
        },
        { ...has(20, 'R.46–47', 'painCbtHas'), note: 'fmFatigueCbtHas' },
      ],
    },
    medicineForGoal(duloxetine, {
      category: 'fmFatigueDrugs',
      context: 'fmFatigueDulContext',
      when: 'fmFatigueDulWhen',
      benefit: 'fmFatigueDulBenefit',
      evidence: [
        {
          heading: 'fmFatigueDulHeading',
          text: 'fmFatigueDulStudy',
          note: 'fmFatigueDulNote',
          citation: 'Welsch et al. · Cochrane · 2018',
          url: 'https://pubmed.ncbi.nlm.nih.gov/29489029/',
          language: 'en',
        },
        {
          heading: 'fmFatigueDulTrialHeading',
          text: 'fmFatigueDulTrial',
          note: 'fmFatigueDulTrialLimit',
          citation: 'Arnold et al. · 2011 · Fig. 1',
          url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3218901/',
          language: 'en',
        },
      ],
    }),
    medicineForGoal(pregabalin, {
      category: 'fmFatigueDrugs',
      context: 'fmFatiguePreContext',
      when: 'fmFatiguePreWhen',
      benefit: 'fmFatiguePreBenefit',
      evidence: [
        {
          heading: 'fmFatiguePreHeading',
          text: 'fmFatiguePreStudy',
          note: 'fmFatiguePreNote',
          citation: 'Macfarlane et al. · EULAR · 2017',
          url: 'https://doi.org/10.1136/annrheumdis-2016-209724',
          language: 'en',
        },
      ],
    }),
  ],
};
