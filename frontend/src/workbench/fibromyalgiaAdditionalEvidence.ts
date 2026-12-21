import type { DossierArticle } from './model';

type Reading = DossierArticle['readings'][number];

// The same publication can support different outcome-specific readings.
export function poolStudy(text: string): Reading {
  return {
    heading: 'guidePoolStudy',
    text,
    note: 'guidePoolScope',
    citation: 'Correyero-León et al. · 2024',
    url: 'https://pubmed.ncbi.nlm.nih.gov/37460329/',
    language: 'en',
  };
}

export function insomniaTrial(text: string, note: string): Reading {
  return {
    heading: 'guideSpin',
    text,
    note,
    citation: 'McCrae et al. · SPIN · 2019',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6424087/',
    language: 'en',
  };
}

export const insomniaFatigue: Reading = {
  heading: 'guideInsomniaFatigueStudy',
  text: 'guideInsomniaFatigueResults',
  note: 'guideInsomniaFatigueLimit',
  citation: 'Martínez et al. · 2014',
  url: 'https://pubmed.ncbi.nlm.nih.gov/23744045/',
  language: 'en',
};

export function amitriptylineReview(text: string, note: string): Reading {
  return {
    heading: 'guideAmiReview',
    text,
    note,
    citation: 'Moore et al. · Cochrane · 2015',
    url: 'https://doi.org/10.1002/14651858.CD011824',
    language: 'en',
  };
}
