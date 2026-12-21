import type {
  DossierArticle,
  DossierGoal,
  DossierGroup,
  DossierOption,
  DossierResult,
} from './model';
import { cbtReview, has, pathakReview } from './fibromyalgiaSources';
import { maintenanceMedicines } from './fibromyalgiaMedicines';
import { sleepGoal } from './fibromyalgiaSleep';
import { fatigueGoal } from './fibromyalgiaFatigue';
import { painSleepCombinations } from './fibromyalgiaCombinations';
import {
  poolStudy,
  insomniaTrial,
  insomniaFatigue,
  amitriptylineReview,
} from './fibromyalgiaAdditionalEvidence';

type Reading = DossierArticle['readings'][number];

function option(group: DossierGroup, name: string): DossierOption {
  const match = group.options.find((item) => item.name === name);
  if (!match) throw new Error('Missing treatment ' + name);
  return match;
}

function source(item: DossierOption, text: string): Reading {
  const match = item.readings.find((reading) => reading.text === text);
  if (!match) throw new Error('Missing source ' + text + ' for ' + item.name);
  return match;
}

const training = option(fatigueGoal, 'fmFatigueTraining');
const cbt = option(fatigueGoal, 'fmFatigueCbt');
const duloxetine = option(fatigueGoal, 'rxDul');
const pregabalin = option(fatigueGoal, 'rxPre');
const insomnia = option(sleepGoal, 'sleepCbt');
const pool = option(sleepGoal, 'sleepPool');
const amitriptyline = option(sleepGoal, 'rxAmi');

const treatments = { training, cbt, duloxetine, pregabalin, insomnia, pool, amitriptyline };
type Treatment = keyof typeof treatments;

function outcome(
  label: string,
  results: Record<Treatment, DossierResult>,
): DossierGoal['criterion'] {
  const cells: Record<string, DossierResult> = {};
  for (const key of Object.keys(treatments) as Treatment[])
    cells[treatments[key].name] = results[key];
  return ['outcome', label, cells];
}

function result(summary: string, first: Reading, ...additional: Reading[]): DossierResult {
  return { summary, readings: [first, ...additional] };
}

function trainingTrial(text: string, note: string): Reading {
  return {
    heading: 'fmMultiTrial',
    text,
    note,
    citation: 'Larsson et al. · 2015 · Tab. 3',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4489359/',
    language: 'en',
  };
}

function painMedicine(item: DossierOption, text: string) {
  return result('fmMultiPainRx', source(option(maintenanceMedicines, item.name), text));
}

const pain = outcome('fmMultiPain', {
  insomnia: result('guidePainInsomnia', insomniaTrial('guidePainSpin', 'guidePainSpinNote')),
  pool: result('guidePainPool', poolStudy('guidePainPoolResult')),
  amitriptyline: result(
    'guidePainAmi',
    source(option(maintenanceMedicines, amitriptyline.name), 'rxAmiStudy'),
    amitriptylineReview('guidePainAmiResult', 'guideAmiLimit'),
  ),
  training: result('fmMultiPainTraining', trainingTrial('fmMultiPainTrial', 'fmMultiPainLimit')),
  cbt: result('fmMultiPainCbt', cbtReview),
  duloxetine: painMedicine(duloxetine, 'rxDulStudy'),
  pregabalin: painMedicine(pregabalin, 'rxPreStudy'),
});

const sleep = outcome('fmMultiSleep', {
  insomnia: result(
    'guideSleepInsomnia',
    source(insomnia, 'fmSleepReview'),
    source(insomnia, 'sleepDigitalStudy'),
  ),
  pool: result('guideSleepPool', source(pool, 'sleepPoolStudy')),
  amitriptyline: result(
    'guideSleepAmi',
    source(amitriptyline, 'sleepAmiStudy'),
    source(amitriptyline, 'rxAmiHas'),
  ),
  training: result('fmMultiSleepTraining', {
    ...source(training, 'fmFatigueTrainingTrial'),
    heading: 'fmMultiSleepTrial',
    text: 'fmMultiSleepTrainingStudy',
    note: 'fmMultiLinkedTrial',
  }),
  cbt: result('fmMultiSleepCbt', {
    ...pathakReview,
    text: 'fmMultiSleepCbtStudy',
    note: 'fmMultiSleepCbtLimit',
  }),
  duloxetine: result('fmMultiSleepDul', {
    ...pathakReview,
    text: 'fmMultiSleepDulStudy',
    note: 'fmMultiSleepDulLimit',
  }),
  pregabalin: result(
    'fmMultiSleepPre',
    source(option(sleepGoal, pregabalin.name), 'sleepPreStudy'),
  ),
});

const fatigue = outcome('fmMultiFatigue', {
  insomnia: result('guideFatigueInsomnia', insomniaFatigue),
  pool: result('guideFatiguePool', poolStudy('guideFatiguePoolResult')),
  amitriptyline: result(
    'guideFatigueAmi',
    amitriptylineReview('guideFatigueAmiResult', 'guideAmiLimit'),
  ),
  training: result(
    'fmMultiFatigueTraining',
    source(training, 'fmFatigueTrainingStudy'),
    source(training, 'fmFatigueTrainingTrial'),
  ),
  cbt: result('fmMultiFatigueCbt', source(cbt, 'fmFatigueCbtStudy')),
  duloxetine: result(
    'fmMultiFatigueDul',
    source(duloxetine, 'fmFatigueDulStudy'),
    source(duloxetine, 'fmFatigueDulTrial'),
  ),
  pregabalin: result('fmMultiFatiguePre', source(pregabalin, 'fmFatiguePreStudy')),
});

const dailyFunction = outcome('fmMultiFunction', {
  insomnia: result(
    'guideFunctionInsomnia',
    insomniaTrial('guideFunctionSpin', 'guideFunctionSpinNote'),
  ),
  pool: result('guideFunctionPool', poolStudy('guideFunctionPoolResult')),
  amitriptyline: result(
    'guideFunctionAmi',
    amitriptylineReview('guideFunctionAmiResult', 'guideGapNote'),
  ),
  training: result(
    'fmMultiFunctionTraining',
    trainingTrial('fmMultiWalkStudy', 'fmMultiWalkLimit'),
  ),
  cbt: result('fmMultiFunctionCbt', {
    ...cbtReview,
    heading: 'fmMultiDisability',
    text: 'fmMultiCbtStudy',
    note: 'fmMultiCbtLimit',
  }),
  duloxetine: result('fmMultiFunctionDul', {
    heading: 'fmMultiSf36',
    text: 'fmMultiDulStudy',
    note: 'fmMultiDulLimit',
    citation: 'Arnold et al. · 2009 · SF-36',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2781036/',
    language: 'en',
  }),
  pregabalin: result('fmMultiFunctionPre', {
    ...source(pregabalin, 'fmFatiguePreStudy'),
    heading: 'fmMultiDisability',
    text: 'fmMultiPreStudy',
    note: 'fmMultiPreLimit',
  }),
});
function medicine(item: DossierOption, context: string, guidance: string): DossierOption {
  if (!item.adverseEffects) throw new Error('Missing safety information for ' + item.name);
  return {
    ...item,
    category: 'guideMedicines',
    context,
    readings: [source(item, guidance), source(item, item.adverseEffects), source(item, 'rxIntro')],
  };
}

export const treatmentComparison: DossierGroup = {
  question: 'fmMulti',
  presentation: {
    intro: 'fmMultiIntro',
    combinations: painSleepCombinations(pain, sleep),
    priorityAssessment: {
      label: 'guidePriorityCheck',
      readings: [source(pregabalin, 'rxGabaHas')],
    },
    goals: [
      {
        label: 'fmMultiPain',
        criterion: pain,
        prompt: 'guidePainPrompt',
        check: 'guidePainCheck',
        benefitSignals: [
          training.name,
          cbt.name,
          pool.name,
          duloxetine.name,
          amitriptyline.name,
          pregabalin.name,
        ],
        featured: [training.name, cbt.name, duloxetine.name, pregabalin.name],
      },
      {
        label: 'fmMultiSleep',
        criterion: sleep,
        prompt: 'guideSleepPrompt',
        check: 'guideSleepCheck',
        benefitSignals: [insomnia.name, pool.name, pregabalin.name],
        featured: [insomnia.name, pool.name, amitriptyline.name, pregabalin.name],
        assessment: sleepGoal.presentation?.assessment,
        followUp: sleepGoal.presentation?.followUp,
      },
      {
        label: 'fmMultiFatigue',
        criterion: fatigue,
        prompt: 'guideFatiguePrompt',
        check: 'guideFatigueCheck',
        benefitSignals: [training.name, cbt.name, pool.name, duloxetine.name, pregabalin.name],
        featured: [training.name, cbt.name, duloxetine.name, pregabalin.name],
        assessment: fatigueGoal.presentation?.assessment,
        followUp: fatigueGoal.presentation?.followUp,
      },
      {
        label: 'guideActivity',
        criterion: dailyFunction,
        prompt: 'guideActivityPrompt',
        check: 'guideActivityCheck',
        benefitSignals: [training.name, cbt.name, pool.name, duloxetine.name],
        featured: [training.name, cbt.name, pool.name, duloxetine.name],
      },
    ],
    assessment: {
      label: 'fmMultiGuidance',
      readings: [
        has(16, 'R.31', 'fmFatigueTrainingHas'),
        { ...has(24, 'R.61–65', 'rxIntro'), heading: 'fmFatigueRx', note: 'rxCheck' },
      ],
    },
    choose: 'optChoose',
    comparison: 'fmMultiCompare',
    caution: 'fmMultiCaution',
    action: 'optPair',
    back: 'fmMultiBack',
    columnAction: 'fmMultiPractice',
    criteria: [
      pain,
      sleep,
      fatigue,
      dailyFunction,
      ['practical', 'optBurden'],
      ['limit', 'optSafety'],
    ],
    followUp: { ...has(18, 'R.37', 'fmMultiFollow'), heading: 'fmMultiFollowTitle' },
  },
  options: [
    {
      ...training,
      context: 'guideTrainingContext',
      readings: [source(training, 'fmFatigueTrainingHas'), source(training, 'fmFatigueFollowUp')],
    },
    { ...cbt, context: 'guideCbtContext', readings: [source(cbt, 'painCbtHas')] },
    {
      ...insomnia,
      context: 'guideInsomniaContext',
      readings: [source(insomnia, 'sleepCbtEffects')],
    },
    { ...pool, context: 'guidePoolContext', readings: [source(pool, 'sleepPoolHas')] },
    medicine(duloxetine, 'guideDulContext', 'rxSnriHas'),
    medicine(amitriptyline, 'rxAmiContext', 'rxAmiHas'),
    {
      ...medicine(pregabalin, 'fmMultiPreContext', 'rxGabaHas'),
      priorityContext: 'guidePreContext',
    },
  ],
};
