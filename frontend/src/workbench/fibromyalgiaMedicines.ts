import type { DossierGroup, DossierArticle, DossierOption } from './model';
import { has, mooreOverview, fibromyalgiaGuidelineUrl } from './fibromyalgiaSources';

type Reading = DossierArticle['readings'][number];

function evidence(
  text: string,
  example?: { followUp: string; treated: number; placebo: number },
): Reading {
  return {
    heading: 'rxReview',
    text,
    ...(example && {
      rates: {
        caption: 'rxEndpoint',
        columns: ['fmTime', 'rxDrug', 'rxPlacebo'],
        rows: [[example.followUp, example.treated, example.placebo]],
      },
      note: 'rxExample',
    }),
    citation: example ? 'Moore et al. · 2025 · Tab. 1' : 'Moore et al. · 2025',
    url: mooreOverview,
    language: 'en',
  };
}

type Product = {
  name: string;
  effects: string;
  caution: string;
  guidance: Reading;
  product: string;
  url: string;
};

function productSafety(spec: Product): Reading {
  return {
    heading: 'rxSafety',
    text: spec.effects,
    note: spec.caution,
    citation: spec.product + ' · ANSM',
    url: spec.url,
    language: 'fr',
  };
}

export const amitriptyline: Product = {
  name: 'rxAmi',
  effects: 'rxAmiEffects',
  caution: 'rxAmiCaution',
  guidance: has(26, 'R.76', 'rxAmiHas'),
  product: 'Laroxyl',
  url: 'https://base-donnees-publique.medicaments.gouv.fr/medicament/65892928/extrait',
};

export const pregabalin: Product = {
  name: 'rxPre',
  effects: 'rxPreEffects',
  caution: 'rxPreCaution',
  guidance: has(26, 'R.82', 'rxGabaHas'),
  product: 'Prégabaline Zydus',
  url: 'https://base-donnees-publique.medicaments.gouv.fr/medicament/69158248/extrait',
};

export const duloxetine: Product = {
  name: 'rxDul',
  effects: 'rxDulEffects',
  caution: 'rxDulCaution',
  guidance: has(26, 'R.78', 'rxSnriHas'),
  product: 'Duloxétine Viatris Santé',
  url: 'https://base-donnees-publique.medicaments.gouv.fr/medicament/63042240/extrait',
};

// Keep the same product record across goals, but require evidence for this specific outcome.
export function medicineForGoal(
  product: Product,
  {
    category,
    context,
    when,
    benefit,
    evidence,
  }: {
    category: string;
    context: string;
    when: string;
    benefit: string;
    evidence: [Reading, ...Reading[]];
  },
): DossierOption {
  return {
    category,
    name: product.name,
    shortName: product.name,
    question: product.name,
    context,
    summary: when,
    when,
    benefit,
    adverseEffects: product.effects,
    limit: product.caution,
    readings: [
      ...evidence,
      product.guidance,
      productSafety(product),
      { ...has(24, 'R.61–65', 'rxIntro'), note: 'rxCheck' },
    ],
  };
}

function medicine(
  spec: Product & {
    context: string;
    when: string;
    benefit: string;
    study: Reading;
  },
): DossierOption {
  return {
    name: spec.name,
    shortName: spec.name,
    context: spec.context,
    when: spec.when,
    benefit: spec.benefit,
    adverseEffects: spec.effects,
    limit: spec.caution,
    question: spec.name,
    summary: spec.when,
    readings: [spec.study, productSafety(spec), spec.guidance],
  };
}

// A product record describes safety. It is not evidence for the fibromyalgia indication.
export const maintenanceMedicines: DossierGroup = {
  question: 'rxEntry',
  presentation: {
    scope: { label: 'rxScope', url: fibromyalgiaGuidelineUrl(24), language: 'fr' },
    intro: 'rxIntro',
    comparison: 'rxCompare',
    caution: 'rxCaution',
    action: 'rxAction',
    back: 'rxBack',
    choose: 'optChoosePair',
    criteria: [
      ['when', 'optWhen'],
      ['benefit', 'rxEndpoint'],
      ['adverseEffects', 'optAdverse'],
      ['limit', 'optSafety'],
    ],
    followUp: {
      ...has(25, 'R.67', 'painMedReassess'),
      heading: 'rxFollowUp',
      note: 'rxCheck',
    },
  },
  options: [
    medicine({
      ...amitriptyline,
      context: 'rxAmiContext',
      when: 'rxAmiWhen',
      benefit: 'rxAmiBenefit',
      study: evidence('rxAmiStudy'),
    }),
    medicine({
      ...duloxetine,
      context: 'rxDulContext',
      when: 'rxDulWhen',
      benefit: 'rxResult',
      study: evidence('rxDulStudy', { followUp: 'rxUp12', treated: 0.36, placebo: 0.23 }),
    }),
    medicine({
      name: 'rxMil',
      context: 'rxMilContext',
      when: 'rxMilWhen',
      benefit: 'rxResult',
      effects: 'rxMilEffects',
      caution: 'rxMilCaution',
      guidance: has(26, 'R.78', 'rxSnriHas'),
      study: evidence('rxMilStudy', { followUp: 'rxFrom8', treated: 0.27, placebo: 0.18 }),
      product: 'Milnacipran Arrow',
      url: 'https://base-donnees-publique.medicaments.gouv.fr/medicament/67587245/extrait',
    }),
    medicine({
      name: 'rxGab',
      context: 'rxGabContext',
      when: 'rxGabWhen',
      benefit: 'rxGabBenefit',
      effects: 'rxGabEffects',
      caution: 'rxGabCaution',
      guidance: has(26, 'R.82', 'rxGabaHas'),
      study: evidence('rxGabStudy'),
      product: 'Gabapentine Sandoz',
      url: 'https://base-donnees-publique.medicaments.gouv.fr/medicament/67077744/extrait',
    }),
    medicine({
      ...pregabalin,
      context: 'rxPreContext',
      when: 'rxPreWhen',
      benefit: 'rxResult',
      study: evidence('rxPreStudy', { followUp: 'rx8to14', treated: 0.22, placebo: 0.14 }),
    }),
  ],
};
