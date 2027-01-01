import type { PhysicianExample } from '../../api/physicianExamples';

const entries: { entry: PhysicianExample['entry']; fr: string; en: string }[] = [
  { entry: 'diagnosis', fr: 'Interpréter un score FiRST', en: 'Interpret a FiRST score' },
  {
    entry: 'treatment',
    fr: 'Comparer les options pour la fibromyalgie',
    en: 'Compare the options for fibromyalgia',
  },
  { entry: 'referral', fr: 'Demander un avis spécialisé', en: 'Ask for a specialist opinion' },
  {
    entry: 'followup',
    fr: 'Réévaluer d’une visite à l’autre',
    en: 'Reassess from one visit to the next',
  },
];

export const fictionalCases = entries.map((item) => ({
  ...item,
  path: '/?' + new URLSearchParams({ mode: 'physician', care: item.entry }),
}));
