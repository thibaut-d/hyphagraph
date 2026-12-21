import { manualResearchPassages, vas } from './research';
import type { DependencyGraph, RetractionCase } from './dependencies';

const painPassage = 'PMID-23728665-analysis-2.1';
const review = manualResearchPassages.find((p) => p.passageId === painPassage);
if (!review) throw new Error('Missing Deare pain comparison');

export const deareReview = review;
export const simulatedDocument = 'SIM-A';

// Table 3, fatigue row T0–T2. These per-protocol counts differ from the
// ten-week pain comparison already indexed for this report.
export const fatigueTrial = {
  document: 'PMID-' + vas.pmid,
  passage: 'PMID-' + vas.pmid + '-table-3-fatigue-T0-T2',
  finding: 'fatigue',
  report: vas,
  url: 'https://pubmed.ncbi.nlm.nih.gov/' + vas.pmid + '/',
  table:
    'https://www.researchgate.net/publication/294720679_Acupuncture_for_Fibromyalgia_in_Primary_Care_A_Randomised_Controlled_Trial#:~:text=Relative%20change%20(with%20respect%20to%20baseline%20measurement)',
  arms: [
    { label: 'rcIndividual', n: 75, change: -24.6 },
    { label: 'rcSham', n: 80, change: -6.4 },
  ],
  p: 0.001,
} as const;

// Only the selected pain comparison from Deare is in this example dossier.
// Other outcomes in the full paper are outside this exercise.
export const acupunctureDependencies: DependencyGraph = {
  findings: [
    {
      id: 'pain',
      citations: [
        { document: review.id, passage: painPassage },
        { document: simulatedDocument, passage: 'SIM-A · P1' },
      ],
    },
    { id: 'fatigue', citations: [{ document: simulatedDocument, passage: 'SIM-A · F1' }] },
  ],
  cards: [
    { id: 'painCard', inputs: ['pain'] },
    { id: 'fatigueCard', inputs: ['fatigue'] },
    { id: 'summary', inputs: ['painCard', 'fatigueCard'] },
  ],
};

export function recordRetraction(at: string): RetractionCase {
  return { notice: { document: simulatedDocument, reason: 'rtNoticeReason', at }, choices: {} };
}
