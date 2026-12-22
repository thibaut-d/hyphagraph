import type { DossierOption, TopicDossier } from './model';
import { fibromyalgiaAccess } from './fibromyalgiaAccess';
import { fibromyalgiaIndex } from './fibromyalgiaIndex';
import { fibromyalgiaComparison } from './fibromyalgiaConditions';

import { cbtReview, eular, has, mooreOverview } from './fibromyalgiaSources';
import {
  acupuncturePositions,
  diagnosticGuide,
  internationalGuide,
} from './fibromyalgiaPerspectives';
import { maintenanceMedicines } from './fibromyalgiaMedicines';
import { sleepGoal } from './fibromyalgiaSleep';
import { fatigueGoal } from './fibromyalgiaFatigue';
import { treatmentComparison } from './fibromyalgiaComparison';
import { hasTreatmentGuide } from './fibromyalgiaGuide';
export { fibromyalgiaGuidelineUrl } from './fibromyalgiaSources';

const rehabilitation = {
  question: 'fmActivityQuestion',
  summary: 'fmActivitySummary',
  readings: [
    { ...has(18, 'R.39–41', 'fmActivityHas'), note: 'painRehabDetails' },
    eular('fmActivityEular', 'Fig. 2'),
  ],
};

const painOptions: DossierOption[] = [
  {
    ...rehabilitation,
    context: 'painRehabContext',
    name: 'painRehabName',
    shortName: 'painRehabShort',
    when: 'painRehabWhen',
    benefit: 'painRehabBenefit',
    limit: 'painRehabLimit',
    access: 'painRehabAccess',
  },
  {
    context: 'painCbtContext',
    name: 'painCbtName',
    shortName: 'painCbtShort',
    when: 'painCbtWhen',
    benefit: 'painCbtBenefit',
    limit: 'painCbtLimit',
    access: 'painCbtAccess',
    question: 'painCbtQuestion',
    summary: 'painCbtWhen',
    readings: [has(20, 'R.46–47', 'painCbtHas'), cbtReview],
  },
  {
    context: 'painMedContext',
    name: 'painMedName',
    shortName: 'painMedShort',
    when: 'painMedWhen',
    benefit: 'painMedBenefit',
    limit: 'painMedLimit',
    access: 'painMedAccess',
    question: 'painMedQuestion',
    explore: { label: 'rxExplore', back: 'rxBackReading', group: maintenanceMedicines },
    summary: 'painMedWhen',
    readings: [
      { ...has(24, 'R.61–65', 'painMedHas'), note: 'painMedLimit' },
      has(25, 'R.67', 'painMedReassess'),
      {
        heading: 'painMedStudy',
        text: 'painMedResults',
        note: 'painMedNote',
        citation: 'Moore et al. · 2025',
        url: mooreOverview,
        language: 'en',
      },
    ],
  },
  {
    context: 'painTensContext',
    name: 'painTensName',
    shortName: 'painTensShort',
    when: 'painTensWhen',
    benefit: 'painTensBenefit',
    limit: 'painTensLimit',
    access: 'painTensAccess',
    question: 'painTensQuestion',
    summary: 'painTensWhen',
    readings: [
      { ...has(29, 'R.98', 'painTensHas'), note: 'painTensAccess' },
      {
        heading: 'painTensStudy',
        text: 'painTensResults',
        note: 'painTensNote',
        citation: 'Dailey et al. · 2026 · Tab. 2',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13032160/',
        language: 'en',
      },
    ],
  },
  {
    context: 'painRtmsContext',
    name: 'painRtmsName',
    shortName: 'painRtmsShort',
    when: 'painRtmsWhen',
    benefit: 'painRtmsBenefit',
    limit: 'painRtmsLimit',
    access: 'painRtmsAccess',
    question: 'fmPainQuestion',
    summary: 'fmPainSummary',
    readings: [
      {
        heading: 'fmTrial',
        text: 'fmDesign',
        rates: {
          caption: 'fmResponse',
          columns: ['fmTime', 'fmActive', 'fmSham'],
          rows: [
            ['fmWeek8', 0.404, 0.184],
            ['fmWeek16', 0.192, 0.224],
          ],
        },
        note: 'fmPainLimit',
        citation: 'Silva et al. · 2025 · Fig. 2',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12106861/#fig2',
        language: 'en',
      },
      has(29, 'R.99', 'fmPainHas'),
    ],
  },
];

export const fibromyalgiaDossier: TopicDossier = {
  directoryLabel: 'homeMedicalDirectory',
  title: 'fmTitle',
  access: fibromyalgiaAccess,
  conceptIndex: fibromyalgiaIndex,
  comparison: fibromyalgiaComparison,
  shortcut: 'fmShortcut',
  open: 'fmOpen',
  introduction: 'fmIntro',
  entries: [
    { situation: 'igOpen', teaser: 'igTeaser', ...internationalGuide },
    { situation: 'dgOpen', teaser: 'dgTeaser', ...diagnosticGuide },
    { situation: 'hasGuideOpen', teaser: 'hasGuideTeaser', ...hasTreatmentGuide },
    { situation: 'fmMulti', teaser: 'fmMultiTopic', ...treatmentComparison },
    {
      situation: 'fmPain',
      teaser: 'fmPainTopic',
      question: 'painChoice',
      options: painOptions,
    },
    { situation: 'fmSleep', teaser: 'fmSleepTopic', ...sleepGoal },
    { situation: 'fmFatigue', teaser: 'fmFatigueTopic', ...fatigueGoal },
    { situation: 'rxEntry', teaser: 'rxTeaser', ...maintenanceMedicines },
    {
      situation: 'fmActivity',
      teaser: 'fmActivityTopic',
      ...rehabilitation,
    },
    {
      situation: 'fmCompare',
      teaser: 'fmCompareTopic',
      question: 'fmCompareQuestion',
      summary: 'fmCompareSummary',
      readings: acupuncturePositions,
    },
  ],
};
