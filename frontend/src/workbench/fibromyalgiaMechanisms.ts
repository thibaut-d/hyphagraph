import type { ComparisonEvidence, ComparisonSource, TopicRelations } from './model';
import { neuropathyReport, smallFibreReview } from './fibromyalgiaSources';

const iasp: ComparisonSource = {
  kind: 'terminology',
  credit: 'pmxIasp',
  url: 'https://www.iasp-pain.org/resources/terminology/',
  language: 'en',
};
function paper(
  author: string,
  year: number,
  pmid: string,
  kind: ComparisonSource['kind'],
): ComparisonSource {
  return {
    kind,
    credit: { author, year },
    language: 'en',
    url: 'https://pubmed.ncbi.nlm.nih.gov/' + pmid + '/',
  };
}
const mixed = paper('Saracoglu', 2025, '41337761', 'consensus');
const terms = paper('Häuser & Kosek', 2026, '41294344', 'discussion');
const galosi: ComparisonSource = {
  kind: 'meta',
  credit: 'pmxFig3',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9139885/',
  language: 'en',
};
const vecchio = paper('Vecchio', 2020, '32478943', 'study');
const serra = paper('Serra', 2014, '24243538', 'study');

export function biopsyEvidence(bay: ComparisonSource) {
  return {
    report: { heading: 'tcGeneral', text: 'tcGeneralText', source: neuropathyReport },
    density: {
      heading: 'pmxDensity',
      text: 'pmxDensityText',
      detail: 'pmxDensityLimit',
      source: galosi,
    },
    diagnosis: { heading: 'pmxDiagnosis', text: 'tcBay', detail: 'tcBayNote', source: bay },
    limit: { heading: 'tcSpecific', text: 'tcSmall', source: smallFibreReview },
  } satisfies Record<string, ComparisonEvidence>;
}

export function fibromyalgiaMechanisms(
  has: ComparisonSource,
  biopsy: ReturnType<typeof biopsyEvidence>,
): TopicRelations {
  return {
    title: 'pmxTitle',
    action: 'pmxAction',
    teaser: 'pmxTeaser',
    overview: 'pmxOverview',
    subject: {
      title: 'dxFm',
      role: 'pmxClinical',
      question: 'pmxFmQuestion',
      answer: 'pmxFmAnswer',
      evidence: [
        { heading: 'pmxClinical', text: 'tcFmExam', source: has },
        { heading: 'pmxMixed', text: 'pmxMixedText', detail: 'pmxMixedLimit', source: mixed },
      ],
      related: ['pmxPlastic', 'pmxNeural', 'pmxTissue'],
    },
    branches: [
      {
        title: 'pmxPlastic',
        role: 'pmxPlasticRole',
        question: 'pmxPlasticQuestion',
        answer: 'pmxPlasticAnswer',
        evidence: [
          { heading: 'pmxDefinition', text: 'pmxPlasticText', detail: 'pmxEncoding', source: iasp },
          { heading: 'pmxDistinction', text: 'pmxPlasticLimit', source: terms },
          { heading: 'pmxMixed', text: 'pmxMixedText', source: mixed },
        ],
        related: ['pmxCentral', 'pmxNeural'],
      },
      {
        title: 'pmxNeural',
        role: 'pmxNeuralRole',
        question: 'pmxNeuralQuestion',
        answer: 'pmxNeuralAnswer',
        evidence: [
          { heading: 'pmxDefinition', text: 'pmxNeuralText', source: iasp },
          {
            heading: 'pmxCriteria',
            text: 'pmxDistribution',
            source: paper('Finnerup', 2016, '27115670', 'criteria'),
          },
          { heading: 'pmxMixed', text: 'pmxMixedText', source: mixed },
        ],
        related: ['pmxBiopsy', 'pmxPlastic'],
      },
      {
        title: 'pmxTissue',
        role: 'pmxTissueRole',
        question: 'pmxTissueQuestion',
        answer: 'pmxTissueAnswer',
        evidence: [
          { heading: 'pmxDefinition', text: 'pmxTissueText', source: iasp },
          { heading: 'pmxMixed', text: 'pmxMixedText', detail: 'pmxMixedLimit', source: mixed },
        ],
        related: ['pmxPlastic', 'pmxNeural'],
      },
    ],
    facets: [
      {
        title: 'pmxCentral',
        role: 'pmxHypothesis',
        question: 'pmxCentralQuestion',
        answer: 'pmxCentralAnswer',
        evidence: [
          { heading: 'pmxMechanism', text: 'pmxCentralText', source: iasp },
          {
            heading: 'pmxIndirect',
            text: 'pmxProxy',
            detail: 'pmxProxyLimit',
            source: {
              kind: 'systematic',
              credit: 'pmxProxyRef',
              language: 'en',
              url: 'https://pubmed.ncbi.nlm.nih.gov/38073369/',
            },
          },
          { heading: 'pmxDistinction', text: 'pmxPlasticLimit', source: terms },
        ],
        related: ['pmxLink', 'pmxPlastic'],
      },
      {
        title: 'pmxBiopsy',
        role: 'pmxFinding',
        question: 'pmxBiopsyQuestion',
        answer: 'pmxBiopsyAnswer',
        evidence: [biopsy.report, biopsy.limit, biopsy.density, biopsy.diagnosis],
        related: ['pmxLink', 'pmxNeural'],
      },
    ],
    unresolved: {
      title: 'pmxLink',
      role: 'pmxOpen',
      question: 'pmxLinkQuestion',
      answer: 'pmxLinkAnswer',
      evidence: [
        { heading: 'pmxOpen', text: 'pmxUnknown', source: smallFibreReview },
        { heading: 'pmxTogether', text: 'pmxStudy', detail: 'pmxStudyLimit', source: vecchio },
        {
          heading: 'pmxPeripheral',
          text: 'pmxPeripheralText',
          detail: 'pmxPeripheralLimit',
          source: serra,
        },
      ],
      related: ['pmxCentral', 'pmxBiopsy'],
    },
  };
}
