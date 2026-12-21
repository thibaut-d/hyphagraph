import type { ComparisonSource, TopicComparison } from './model';
import { fibromyalgiaGuidelineUrl } from './fibromyalgiaSources';
import { biopsyEvidence, fibromyalgiaMechanisms } from './fibromyalgiaMechanisms';
import { jansch, lin, priori, sene } from './fibromyalgiaIndex';

function paper({
  author,
  year,
  url,
}: {
  author: string;
  year: number;
  url: string;
}): ComparisonSource {
  return { kind: 'study', credit: { author, year }, url, language: 'en' };
}

const has: ComparisonSource = {
  kind: 'guide',
  credit: 'tcHAS',
  url: fibromyalgiaGuidelineUrl(11),
  language: 'fr',
};

const baySmidt = paper({
  author: 'Bay-Smidt',
  year: 2025,
  url: 'https://pubmed.ncbi.nlm.nih.gov/40913368/',
});
const biopsy = biopsyEvidence(baySmidt);
const overlap = paper(priori);
const timing = paper({
  author: 'Birnbaum',
  year: 2019,
  url: 'https://pubmed.ncbi.nlm.nih.gov/30221483/',
});

export const fibromyalgiaComparison: TopicComparison = {
  relations: fibromyalgiaMechanisms(has, biopsy),
  title: 'tcTitle',
  entries: [
    {
      topic: 'dxFm',
      signs: { text: 'tcFmSign', source: has },
      investigations: { text: 'tcFmExam', source: has },
    },
    {
      topic: 'dgFibres',
      signs: { text: 'tcSfSign', source: paper(jansch) },
      investigations: {
        text: 'tcSfExam',
        source: paper({
          author: 'Devigili',
          year: 2019,
          url: 'https://pubmed.ncbi.nlm.nih.gov/31665231/',
        }),
      },
    },
    {
      topic: 'sfnSjo',
      signs: {
        text: 'tcSjSign',
        source: {
          kind: 'information',
          credit: 'tcACR',
          url: 'https://rheumatology.org/I-Am-A/Patient-Caregiver/Diseases-Conditions/Sjogrens-Syndrome',
          language: 'en',
        },
      },
      investigations: {
        text: 'tcSjExam',
        source: {
          kind: 'criteria',
          credit: 'tcClass',
          url: 'https://pubmed.ncbi.nlm.nih.gov/27789466/',
          language: 'en',
        },
      },
    },
  ],
  pairs: [
    {
      topics: ['dxFm', 'dgFibres'],
      context: biopsy.report,
      summary: biopsy.limit,
      studies: [biopsy.density, biopsy.diagnosis],
      highlight: {
        heading: 'tcBiopsy',
        queries: ['tcQueryBiopsy', 'tcQuerySkin', 'tcQueryFm', 'tcQueryTest', 'tcQueryFibre'],
        disclosure: 'tcMeasures',
        distinction: 'tcDifferent',
      },
    },
    {
      topics: ['dxFm', 'sfnSjo'],
      summary: { text: 'tcOverlapFm', source: overlap },
      studies: [
        { heading: 'tcCriteria', text: 'tcPriori', detail: 'tcReverse', source: overlap },
        { heading: 'tcDryness', text: 'tcDry', source: paper(lin) },
      ],
    },
    {
      topics: ['dgFibres', 'sfnSjo'],
      summary: { text: 'tcOverlapSf', source: timing },
      studies: [
        { heading: 'tcChronology', text: 'tcBirnbaum', detail: 'tcTiming', source: timing },
        { heading: 'tcSelection', text: 'tcSene', source: paper(sene) },
      ],
    },
  ],
  contrast: {
    topics: ['dxFm', 'dgFibres'],
    study: jansch,
    outcomes: ['lookupBurning', 'dxFatigue'],
    heading: 'tcContrast',
    limit: 'tcScope',
  },
  scope: 'tcTriple',
};
