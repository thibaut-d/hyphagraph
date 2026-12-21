import type { ComparisonSource, DossierArticle } from './model';

// The society report evaluates tests for suspected small fibre neuropathy.
// The review addresses interpretation in fibromyalgia specifically.
export const neuropathyReport = {
  kind: 'report',
  credit: 'tcAANEM',
  language: 'en',
  url: 'https://pubmed.ncbi.nlm.nih.gov/41670166/',
} satisfies ComparisonSource;
export const smallFibreReview = {
  kind: 'review',
  credit: 'tcReview',
  language: 'en',
  url: 'https://pubmed.ncbi.nlm.nih.gov/39726855/',
} satisfies ComparisonSource;

export const fibromyalgiaGuidelineUrl = (page: number) =>
  'https://www.has-sante.fr/upload/docs/application/pdf/2025-07/fibromyalgie_de_ladulte_conduite_diagnostique_et_strategie_therapeutique_-_recommandations.pdf#page=' +
  page;

export function has(
  page: number,
  section: string,
  text: string,
): DossierArticle['readings'][number] {
  return {
    heading: 'fmFrance',
    text,
    citation: 'HAS · ' + section + ' · p. ' + page,
    url: fibromyalgiaGuidelineUrl(page),
    language: 'fr' as const,
  };
}

export function eular(text: string, locator = 'Tab. 3') {
  return {
    heading: 'fmEurope',
    text,
    citation: 'EULAR · ' + locator,
    url: 'https://doi.org/10.1136/annrheumdis-2016-209724',
    language: 'en' as const,
  };
}

export const mooreOverview = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12048062/';

export const cbtReview: DossierArticle['readings'][number] = {
  heading: 'painCbtStudy',
  text: 'painCbtResults',
  note: 'painCbtLimit',
  citation: 'Bernardy et al. · Cochrane · 2013',
  url: 'https://www.cochrane.org/evidence/CD009796_cognitive-behavioural-therapies-fibromyalgia-syndrome',
  language: 'en',
};

export const pathakReview = {
  heading: 'sleepStudy',
  citation: 'Pathak et al. · 2025',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12316380/',
  language: 'en',
} as const;
