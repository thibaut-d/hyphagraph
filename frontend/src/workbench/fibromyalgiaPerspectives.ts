import type { DossierArticle, DossierGuide } from './model';
import { eular, has } from './fibromyalgiaSources';
import { differentialMap } from './fibromyalgiaDifferential';

type Reading = DossierArticle['readings'][number];
const niceUrl = 'https://www.nice.org.uk/guidance/ng193/chapter/Recommendations';
const fdaLabel = 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/219428s000lbl.pdf';

function nice(section: string, text: string): Reading {
  return {
    heading: 'fmEngland',
    text,
    citation: 'NICE § ' + section,
    url: niceUrl,
    language: 'en',
  };
}

function cdc(text: string): Reading {
  return {
    heading: 'igCdc',
    text,
    citation: 'CDC · Rec. 2',
    url: 'https://www.cdc.gov/mmwr/volumes/71/rr/rr7103a1.htm',
    language: 'en',
  };
}

// The acupuncture shortcut and the international guide share the exact same readings.
export const europeanAcupuncture = eular('fmCompareEular');
export const acupuncturePositions: Reading[] = [
  has(30, 'R.106', 'fmCompareHas'),
  europeanAcupuncture,
  {
    ...nice('1.2.5', 'fmNice'),
    note: 'fmNiceLimit',
    url: 'https://www.nice.org.uk/guidance/ng193/resources/chronic-pain-primary-and-secondary-in-over-16s-assessment-of-all-chronic-pain-and-management-of-chronic-primary-pain-pdf-66142080468421#page=12',
  },
  cdc('igAcCdc'),
];

// These are editorial groupings of questions. Do not infer a vote or assign
// a negative position when a document does not address the question.
export const internationalGuide: DossierGuide = {
  question: 'igOpen',
  status: 'hasGuideStatus',
  issuer: 'igIssuer',
  summary: 'igSummary',
  back: 'igBack',
  scope: {
    label: 'igScope',
    items: ['igFrScope', 'igEuScope', 'igUkScope', 'igUsScope', 'igFdaScope'],
  },
  filters: {
    label: 'igFilter',
    items: [
      { label: 'igAll' },
      { label: 'igYes', categories: ['igAgree'] },
      { label: 'igDiff', categories: ['igDisagree', 'igCriteria'] },
      { label: 'igUs', categories: ['igUpdate'] },
    ],
  },
  sections: [
    {
      category: 'igCriteria',
      question: 'igPain',
      teaser: 'igPainTeaser',
      summary: 'igPainSummary',
      readings: [
        has(11, 'R.16', 'igPainHas'),
        eular('igPainEu', 'Fig. 2'),
        nice('1.1.8', 'igPainNice'),
        cdc('igPainCdc'),
      ],
    },
    {
      category: 'igAgree',
      question: 'igActivity',
      teaser: 'igActivityTeaser',
      summary: 'igActivitySummary',
      readings: [
        has(16, 'R.30–32', 'igActHas'),
        eular('igActEu'),
        nice('1.2.1–2', 'igActNice'),
        cdc('igActCdc'),
      ],
    },
    {
      category: 'igDisagree',
      question: 'igPreg',
      teaser: 'igPregTeaser',
      summary: 'igPregSummary',
      readings: [
        has(26, 'R.82', 'igPregHas'),
        eular('igPregEu', 'Fig. 2'),
        nice('1.2.10–11', 'igPregNice'),
        cdc('igPregCdc'),
      ],
    },
    {
      category: 'igUpdate',
      question: 'igCyclo',
      teaser: 'igCycloTeaser',
      summary: 'igCycloSummary',
      readings: [
        has(25, 'R.75', 'igCycloHas'),
        eular('igCycloEu', 'Fig. 2'),
        {
          heading: 'igFda',
          text: 'igCycloFda',
          citation: 'FDA § 1',
          url: fdaLabel + '#page=1',
          language: 'en',
        },
        {
          heading: 'igResults',
          text: 'igCycloTrials',
          citation: 'FDA · p. 14–15',
          url: fdaLabel + '#page=14',
          language: 'en',
        },
      ],
    },
    {
      category: 'igDisagree',
      question: 'igAc',
      teaser: 'igAcTeaser',
      summary: 'igAcSummary',
      readings: acupuncturePositions,
    },
    {
      category: 'igAgree',
      question: 'igOpioids',
      teaser: 'igOpTeaser',
      summary: 'igOpSummary',
      readings: [
        has(25, 'R.72–74', 'igOpHas'),
        eular('igOpEu', '2017'),
        nice('1.2.10–11', 'igOpNice'),
        cdc('igPainCdc'),
      ],
    },
  ],
};

export const diagnosticGuide: DossierGuide = {
  question: 'dgOpen',
  status: 'hasGuideStatus',
  issuer: 'igIssuer',
  summary: 'dgSummary',
  back: 'dgBack',
  map: differentialMap,
  sections: [
    {
      category: 'dgOther',
      question: 'dgChange',
      teaser: 'dgChangeTeaser',
      summary: 'dgChangeSummary',
      readings: [
        has(11, 'R.14', 'dgChangeHas'),
        has(9, 'R.8', 'dgChangeExamples'),
        nice('1.1.5–7', 'dgChangeNice'),
        {
          heading: 'dgAFP',
          text: 'dgAFPText',
          citation: 'AFP · 2023',
          url: 'https://www.aafp.org/pubs/afp/issues/2023/0200/fibromyalgia.html',
          language: 'en',
        },
      ],
    },
  ],
};
