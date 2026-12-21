import type { DossierCombinations, DossierGoal } from './model';
import { has, pathakReview } from './fibromyalgiaSources';

type Outcome = DossierGoal['criterion'];

// The study design establishes joint exposure. Individual outcome tags never do.
export function painSleepCombinations(pain: Outcome, sleep: Outcome): DossierCombinations {
  return {
    scope: [pain, sleep],
    intro: 'assocIntro',
    trials: [
      {
        members: ['fmFatigueCbt', 'sleepCbt'],
        question: 'assocCbt',
        context: 'assocCbtContext',
        outcomes: ['assocCbtPain', 'assocCbtSleep'],
        summary: 'assocCbtSummary',
        readings: [
          {
            heading: 'assocCbtDesign',
            text: 'assocCbtFindings',
            note: 'assocCbtLimits',
            citation: 'Lami et al. · 2018 · Tab. 3–4',
            url: 'https://cris.maastrichtuniversity.nl/ws/files/76246110/Vlaeyen_2018_Efficacy_of_combined_cognitive_behavioral.pdf#page=8',
            language: 'en',
          },
          { ...pathakReview, heading: 'assocReview', text: 'assocCbtReview', note: 'assocCbtRisk' },
        ],
      },
      {
        members: ['rxDul', 'rxPre'],
        question: 'assocDrugs',
        context: 'assocDrugContext',
        outcomes: ['assocDrugPain', 'assocDrugSleep'],
        summary: 'assocDrugSummary',
        readings: [
          {
            heading: 'assocTrial',
            text: 'assocDrugResults',
            note: 'assocDrowsy',
            citation: 'Gilron et al. · 2016',
            url: 'https://pubmed.ncbi.nlm.nih.gov/26982602/',
            language: 'en',
          },
          {
            heading: 'assocDrugReview',
            text: 'assocDrugLimits',
            citation: 'Thorpe et al. · Cochrane · 2018',
            url: 'https://doi.org/10.1002/14651858.CD010585.pub2',
            language: 'en',
          },
          { ...has(26, 'R.82', 'rxGabaHas'), note: 'assocHasScope' },
        ],
      },
    ],
    separateExample: {
      members: ['fmFatigueTraining', 'sleepCbt'],
      question: 'assocExample',
      context: 'assocSeparateContext',
      outcomes: ['assocExamplePain', 'assocExampleSleep'],
      summary: 'assocGap',
      readings: [
        { ...pain[2].fmFatigueTraining.readings[0], heading: 'assocTrainingReading' },
        { ...sleep[2].sleepCbt.readings[0], heading: 'assocInsomniaReading' },
      ],
    },
  };
}
