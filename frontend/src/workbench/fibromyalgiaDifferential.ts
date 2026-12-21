import type { DossierArticle, DossierBranch, DossierMap } from './model';
import { has, neuropathyReport, smallFibreReview } from './fibromyalgiaSources';
import { neuropathyNetwork } from './neuropathyNetwork';

type Reading = DossierArticle['readings'][number];

function study(heading: string, text: string, pmid: string): Reading {
  return {
    heading,
    text,
    citation: 'PubMed',
    url: 'https://pubmed.ncbi.nlm.nih.gov/' + pmid + '/',
    language: 'en',
  };
}

function nhs(path: string, text: string): Reading {
  return {
    heading: 'dxNhs',
    text,
    citation: 'NHS',
    url: 'https://www.nhs.uk/conditions/' + path + '/',
    language: 'en',
  };
}

const fibromyalgia: DossierBranch = {
  question: 'dxFm',
  subtitle: 'sfnFmScope',
  feature: 'dxFmSign',
  investigation: 'dxFmTest',
  summary: 'dgCriteriaSummary',
  readings: [
    has(11, 'R.15', 'dgCriteriaHas'),
    study('dgWolfe', 'dgWolfeText', '27916278'),
    has(10, 'R.9–11', 'dgTests'),
    nhs('fibromyalgia', 'dxFmNhs'),
  ],
};

const smallFibres: DossierBranch = {
  question: 'dgFibres',
  subtitle: 'sfnScope',
  feature: 'dxSfSign',
  investigation: 'dxSfTest',
  summary: 'dgFibresSummary',
  summarySources: [neuropathyReport],
  readings: [
    {
      heading: 'dxEurope',
      text: 'dxSfBiopsy',
      note: 'dxSfGrade',
      citation: 'EAN · 2023',
      url: 'https://onlinelibrary.wiley.com/doi/full/10.1111/ene.15831',
      language: 'en',
    },
    {
      heading: 'dgReview',
      text: 'tcSmall',
      citation: 'PubMed',
      url: smallFibreReview.url,
      language: smallFibreReview.language,
    },
    study('dgDevigili', 'dgDevigiliText', '31665231'),
    study('dgJansch', 'dgJanschText', '38283649'),
    {
      heading: 'sfnDefinition',
      text: 'sfnDefinitionText',
      citation: 'PMC',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11853085/',
      language: 'en',
    },
  ],
};

const carpalTunnel: DossierBranch = {
  question: 'dxCarpal',
  feature: 'dxCtSign',
  investigation: 'dxCtTest',
  summary: 'dxCtSummary',
  readings: [
    {
      heading: 'dxUsInfo',
      text: 'dxCtPattern',
      citation: 'OrthoInfo',
      url: 'https://orthoinfo.aaos.org/en/diseases--conditions/carpal-tunnel-syndrome/',
      language: 'en',
    },
    {
      heading: 'dxUsGuide',
      text: 'dxCtGuide',
      note: 'dxCtGrade',
      citation: 'AAOS · p. 6',
      url: 'https://new.aaos.org/globalassets/quality-and-practice-resources/carpal-tunnel/carpal-tunnel-2024/cts-cpg.pdf#page=6',
      language: 'en',
    },
  ],
};

const arthritisUrl = 'https://www.nice.org.uk/guidance/ng100/chapter/Recommendations';
const rheumatoidArthritis: DossierBranch = {
  question: 'dxRa',
  feature: 'dxRaSign',
  investigation: 'dxRaTest',
  summary: 'dxRaSummary',
  readings: [
    {
      heading: 'dxReferral',
      text: 'dxRaRefer',
      note: 'dxRaLimit',
      citation: 'NICE § 1.1.1',
      url: arthritisUrl,
      language: 'en',
    },
    {
      heading: 'dxEngland',
      text: 'dxRaGuide',
      citation: 'NICE § 1.1.2–4',
      url: arthritisUrl,
      language: 'en',
    },
    nhs('rheumatoid-arthritis/symptoms', 'dxRaNhs'),
  ],
};

const myositis: DossierBranch = {
  question: 'dxMuscle',
  feature: 'dxMuscleSign',
  investigation: 'dxMuscleTest',
  summary: 'dxMuscleSummary',
  readings: [
    nhs('myositis', 'dxMuscleNhs'),
    {
      heading: 'dxUsInfo',
      text: 'dxMuscleAcr',
      note: 'dxMuscleGrade',
      citation: 'ACR · 2025',
      url: 'https://rheumatology.org/patients/inflammatory-myopathies',
      language: 'en',
    },
    has(9, 'R.8', 'dxMuscleHas'),
  ],
};

const thyroid: DossierBranch = {
  question: 'dxThyroid',
  feature: 'dxThSign',
  investigation: 'dxThTest',
  summary: 'dxThSummary',
  readings: [
    nhs('underactive-thyroid-hypothyroidism', 'dxThNhs'),
    {
      heading: 'dxEngland',
      text: 'dxThNice',
      citation: 'NICE § 1.2.8–9',
      url: 'https://www.nice.org.uk/guidance/ng145/chapter/recommendations',
      language: 'en',
    },
    {
      heading: 'dxThEvidence',
      text: 'dxThGrade',
      citation: 'NICE · NG145',
      url: 'https://www.nice.org.uk/guidance/ng145/chapter/Rationale-and-impact',
      language: 'en',
    },
    has(10, 'R.9', 'dxThHas'),
  ],
};

const sleepUrl =
  'https://www.nice.org.uk/guidance/NG202/chapter/1-obstructive-sleep-apnoeahypopnoea-syndrome';
const sleepApnoea: DossierBranch = {
  question: 'dxApnoea',
  feature: 'dxApSign',
  investigation: 'dxApTest',
  summary: 'dxApSummary',
  readings: [
    {
      heading: 'dxEngland',
      text: 'dxApPattern',
      citation: 'NICE § 1.1.1',
      url: sleepUrl,
      language: 'en',
    },
    {
      heading: 'dxApStudy',
      text: 'dxApNice',
      citation: 'NICE § 1.3.1–4',
      url: sleepUrl,
      language: 'en',
    },
    {
      heading: 'dxApLimit',
      text: 'dxApNegative',
      note: 'dxApGrade',
      citation: 'NICE § 1.3.5–6',
      url: sleepUrl,
      language: 'en',
    },
  ],
};

// Each edge denotes a documented shared feature. The branches are illustrative
// and unordered. Reuse the same evidence even when the entry point changes.
export const differentialMap: DossierMap = {
  network: neuropathyNetwork(fibromyalgia, smallFibres),
  topicLabel: 'dxTopic',
  viewLabel: 'dxCompare',
  features: 'dxFeatures',
  investigations: 'dxTests',
  caveat: 'dxCaveat',
  topics: [
    { label: 'dxTingling', branches: [fibromyalgia, smallFibres, carpalTunnel] },
    {
      label: 'dxPain',
      branches: [
        { ...fibromyalgia, feature: 'dxFmPain' },
        rheumatoidArthritis,
        myositis,
        smallFibres,
        { ...carpalTunnel, feature: 'dxCtPain' },
      ],
    },
    {
      label: 'dxFatigue',
      branches: [
        { ...fibromyalgia, feature: 'dxFmFatigue' },
        thyroid,
        sleepApnoea,
        { ...myositis, feature: 'dxMuscleFatigue' },
        { ...rheumatoidArthritis, feature: 'dxRaFatigue' },
      ],
    },
    {
      label: 'dxBurning',
      branches: [
        smallFibres,
        { ...carpalTunnel, feature: 'dxCtBurning' },
        { ...fibromyalgia, feature: 'dxFmBurning' },
      ],
      references: [
        { label: 'lookupStudy', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10811691/' },
        { label: 'lookupHand', url: carpalTunnel.readings[0].url },
      ],
    },
  ],
};
