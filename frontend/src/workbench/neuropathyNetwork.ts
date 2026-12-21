import type { DossierArticle, DossierLink, DossierNetwork } from './model';
import { reportSource } from './coeliacEvidence';

type Reading = DossierArticle['readings'][number];
const cohortUrl = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5814938/';
const cohortCitation = { title: 'de Greef et al. · 2018', url: cohortUrl, language: 'en' as const };

function paper(
  heading: string,
  text: string,
  citation: string,
  url: string,
  note?: string,
): Reading {
  return { heading, text, citation, url, language: 'en', note };
}

const cohort = (text: string) => paper('sfnCohort', text, 'PMC', cohortUrl);
const sjogrenGuide = paper(
  'sfnSjGuide',
  'sfnSjContext',
  'R. 8 · p. 11',
  'https://info.sjogrens.org/hubfs/Sj%C3%B6grens_Foundation_PNS_CPG_2026.pdf#page=11',
  'sfnSjGrade',
);

const diabetes: DossierArticle = {
  question: 'sfnDiabetes',
  summary: 'sfnDiabetesSummary',
  readings: [
    paper(
      'sfnReview',
      'sfnDiabetesCause',
      'CCJM · p. 806',
      'https://www.ccjm.org/content/ccjom/85/10/801.full.pdf#page=6',
    ),
    paper('sfnAda', 'sfnDiabetesTests', 'ADA § 12', 'https://doi.org/10.2337/dc25-S012'),
    cohort('sfnDiabetesCohort'),
  ],
};

const deficiency: DossierArticle = {
  question: 'sfnB12',
  summary: 'sfnB12Summary',
  readings: [
    paper(
      'sfnReview',
      'sfnB12Cause',
      'CCJM · p. 806',
      'https://www.ccjm.org/content/ccjom/85/10/801.full.pdf#page=6',
    ),
    paper(
      'sfnNice',
      'sfnB12Test',
      'NG239 § 1.3',
      'https://www.nice.org.uk/guidance/ng239/chapter/Recommendations',
      'sfnB12Limit',
    ),
    cohort('sfnB12Cohort'),
  ],
};

const sjogren: DossierArticle = {
  question: 'sfnSjo',
  summary: 'sfnSjoSummary',
  readings: [
    sjogrenGuide,
    paper(
      'sfnSene',
      'sfnSjoCases',
      'PubMed',
      'https://pubmed.ncbi.nlm.nih.gov/23982054/',
      'sfnSjoLimit',
    ),
    cohort('sfnSjoCohort'),
  ],
};

const sarcoidosis: DossierArticle = {
  question: 'sfnSarco',
  summary: 'sfnSarcoSummary',
  readings: [
    paper(
      'sfnTavee',
      'sfnSarcoCases',
      'PubMed',
      'https://pubmed.ncbi.nlm.nih.gov/28318820/',
      'sfnSarcoLimit',
    ),
    paper(
      'sfnSarcoReview',
      'sfnSarcoReviewText',
      'PMC',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC8495503/',
    ),
    cohort('sfnSarcoCohort'),
  ],
};

const immunoglobulins: DossierArticle = {
  question: 'sfnIg',
  summary: 'sfnIgSummary',
  readings: [
    paper('sfnUS', 'sfnIgAgainst', 'AANEM · 2023', 'https://pubmed.ncbi.nlm.nih.gov/37432872/'),
    sjogrenGuide,
    paper(
      'sfnGeerts',
      'sfnIgTrial',
      'Geerts · 2021',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC8205474/',
      'sfnIgRisk',
    ),
  ],
};

const lacosamide: DossierArticle = {
  question: 'sfnLac',
  summary: 'sfnLacSummary',
  readings: [
    paper(
      'sfnLacEfficacy',
      'sfnLacTrial',
      'Brain · Tab. 2',
      'https://academic.oup.com/brain/article/142/2/263/5289372',
      'sfnLacAlt',
    ),
    paper(
      'sfnLacSafety',
      'sfnLacSafetyText',
      'Brain · Tab. 3–4',
      'https://doi.org/10.1093/brain/awy329',
    ),
  ],
};

const painTrial: DossierArticle = {
  question: 'sfnPain',
  summary: 'sfnPainSummary',
  readings: [
    paper(
      'sfnHo',
      'sfnPainTrial',
      'PubMed',
      'https://pubmed.ncbi.nlm.nih.gov/19013718/',
      'sfnPainLimit',
    ),
    paper(
      'sfnPainReview',
      'sfnPainDesign',
      'PMC',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC3086960/',
    ),
  ],
};

const prediabetes: DossierArticle = {
  question: 'sfnPre',
  summary: 'sfnPreSummary',
  readings: [
    paper(
      'sfnPreSignal',
      'sfnPreSignalText',
      'Asghar · 2014',
      'https://pubmed.ncbi.nlm.nih.gov/24969581/',
      'sfnPreSignalLimit',
    ),
    paper(
      'sfnPreOther',
      'sfnPreOtherText',
      'Thaisetthawatkul · 2020',
      'https://pubmed.ncbi.nlm.nih.gov/32012301/',
      'sfnPreOtherLimit',
    ),
  ],
};

const antibodies: DossierArticle = {
  question: 'sfnTs',
  summary: 'sfnTsSummary',
  readings: [
    paper(
      'sfnTsSignal',
      'sfnTsSignalText',
      'Levine · 2020',
      'https://pubmed.ncbi.nlm.nih.gov/31650561/',
    ),
    paper(
      'sfnTsLimit',
      'sfnTsLimitText',
      'Chompoopong · 2023',
      'https://pubmed.ncbi.nlm.nih.gov/37294321/',
      'sfnTsLimitNote',
    ),
  ],
};

const causes = {
  label: 'sfnCauses',
  summary: 'sfnCausesInfo',
  summaryHeading: 'sfnCohortScope',
  citation: cohortCitation,
  coverage: {
    label: 'sfnCoverageLabel',
    introduction: 'sfnScopeIntro',
    topics: ['sfnCeliac', 'sfnThyroid'],
    note: 'sfnScopeLimit',
    source: reportSource,
    reportable: true,
  },
} satisfies NonNullable<DossierLink['group']>;
const associated = { label: 'sfnAssociated', summary: 'sfnAssocInfo', citation: cohortCitation };
const treatments = { label: 'sfnTreatments', summary: 'sfnTreatInfo' };

// A pair is a single connection. Its two captions depend on the direction of travel.
export function neuropathyNetwork(
  fibromyalgia: DossierArticle,
  neuropathy: DossierArticle,
): DossierNetwork {
  function link(
    article: DossierArticle,
    relation: string,
    teaser: string,
    group?: DossierLink['group'],
  ): DossierLink {
    return { article, relation, teaser, group };
  }
  const studied = link(neuropathy, 'sfnInPopulation', 'sfnBackTrial');
  const overlap = link(neuropathy, 'sfnAlsoSeen', 'sfnBackAssoc');
  return {
    label: 'sfnNetwork',
    pairs: [
      [
        link(fibromyalgia, 'sfnDistinguish', 'sfnBackFm'),
        link(neuropathy, 'sfnDistinguish', 'sfnGoSf'),
      ],
      [
        link(neuropathy, 'sfnPossibleEffect', 'sfnBackDiabetes'),
        link(diabetes, 'sfnPossibleCause', 'sfnDiabetesCue', causes),
      ],
      [
        link(neuropathy, 'sfnPossibleEffect', 'sfnBackB12'),
        link(deficiency, 'sfnPossibleCause', 'sfnB12Cue', causes),
      ],
      [
        link(neuropathy, 'sfnDebated', 'sfnFromPre'),
        link(prediabetes, 'sfnDebated', 'sfnPreCue', causes),
      ],
      [
        link(neuropathy, 'sfnHypothesis', 'sfnFromTs'),
        link(antibodies, 'sfnHypothesis', 'sfnTsCue', causes),
      ],
      [overlap, link(sjogren, 'sfnAlsoSeen', 'sfnSjoCue', associated)],
      [overlap, link(sarcoidosis, 'sfnAlsoSeen', 'sfnSarcoCue', associated)],
      [studied, link(immunoglobulins, 'sfnStudied', 'sfnIgCue', treatments)],
      [studied, link(lacosamide, 'sfnStudied', 'sfnLacCue', treatments)],
      [studied, link(painTrial, 'sfnStudied', 'sfnPainCue', treatments)],
      [
        link(sjogren, 'sfnSubgroup', 'sfnBackSj'),
        link(immunoglobulins, 'sfnStudyQuestion', 'sfnIgFromSjo'),
      ],
    ],
  };
}
