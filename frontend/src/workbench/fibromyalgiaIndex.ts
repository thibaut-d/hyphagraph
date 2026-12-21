import type { ConceptIndex, ConceptStudy } from './model';

export const jansch: ConceptStudy = {
  author: 'Jänsch',
  topicLink: { subjects: ['dxFm', 'dgFibres'], reason: 'cgJaReason' },
  groups: [
    {
      subjects: ['dxFm'],
      population: 'cgWomen',
      total: 158,
      observations: [
        { term: 'dxFatigue', count: 139 },
        { term: 'lookupBurning', count: 66 },
      ],
    },
    {
      subjects: ['dgFibres'],
      population: 'cgWomen',
      total: 53,
      observations: [
        { term: 'dxFatigue', count: 3 },
        { term: 'lookupBurning', count: 45 },
      ],
    },
  ],
  year: 2024,
  locator: 'cxTables24',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10811691/',
  reported: ['dxFm', 'dxFatigue', 'dgFibres'],
  broader: { lookupBurning: 'cxAnyBurn' },
  population: 'cxJaPopulation',
  result: 'cxJaResult',
  limit: 'cxJaLimit',
};
export const lin: ConceptStudy = {
  author: 'Lin',
  groups: [
    {
      subjects: ['dxFm'],
      population: 'cgPrimaryFm',
      total: 42,
      observations: [{ term: 'cxDry', count: 35 }],
    },
  ],
  year: 2024,
  locator: 'cxTable2',
  url: 'https://www.mdpi.com/2075-1729/14/8/1043',
  reported: ['dxFm', 'cxDry'],
  population: 'cxLinPopulation',
  result: 'cxLinResult',
  limit: 'cxLinLimit',
};
export const priori: ConceptStudy = {
  author: 'Priori',
  topicLink: { subjects: ['sfnSjo', 'dxFm'], reason: 'cgPrReason' },
  groups: [
    {
      subjects: ['sfnSjo'],
      population: 'cgPrimarySjo',
      total: 35,
      observations: [
        { term: 'dxFm', measure: 'cgCriteria', count: 7 },
        { term: 'dxFatigue', count: 30 },
      ],
    },
  ],
  year: 2010,
  locator: 'cxAbstract',
  url: 'https://pubmed.ncbi.nlm.nih.gov/21176426/',
  reported: ['dxFm', 'dxFatigue', 'sfnSjo'],
  population: 'cxPrPopulation',
  result: 'cxPrResult',
  limit: 'cxPrLimit',
};
export const sene: ConceptStudy = {
  author: 'Sène',
  topicLink: { subjects: ['sfnSjo', 'dgFibres'], reason: 'cgSeReason' },
  groups: [
    {
      subjects: ['sfnSjo', 'dgFibres'],
      population: 'cgBoth',
      total: 40,
      observations: [
        { term: 'cxDry', count: 40 },
        { term: 'lookupBurning', count: 36 },
      ],
    },
  ],
  year: 2013,
  locator: 'cxTable3',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4553978/',
  reported: ['cxDry', 'dgFibres', 'sfnSjo'],
  broader: { lookupBurning: 'cxAnyBurn' },
  population: 'cxSePopulation',
  result: 'cxSeResult',
  limit: 'cxSeLimit',
};

export const fibromyalgiaIndex: ConceptIndex = {
  terms: [
    { label: 'dxFm', aliases: 'cxFmAliases', destination: 'fmTitle' },
    { label: 'lookupBurning', aliases: 'cxBurnAliases' },
    { label: 'dxFatigue' },
    { label: 'cxDry', aliases: 'cxDryAliases' },
    { label: 'dgFibres', aliases: 'cxFibreAliases', destination: 'dgFibres' },
    { label: 'sfnSjo', aliases: 'cxSjAliases', destination: 'sfnSjo' },
  ],
  example: ['dxFm', 'lookupBurning', 'dxFatigue', 'cxDry'],
  studies: [jansch, lin, priori, sene],
  connections: [
    { via: 'sfnSjo', destination: 'sfnSjo', sides: [priori, sene] },
    { via: 'dxFm', destination: 'fmTitle', sides: [jansch, lin] },
  ],
};
