import notes from './physicianReadings.json';
import type { Language } from './discovery';
import type { Topic } from './studyReading';

type Wording = Record<Language, string>;
type Explanation = {
  date?: string;
  question: Wording;
  answer: Wording;
  limits: Wording;
  compilation: string;
  version: string;
};

// The catalogue plugin checks this version against the entire study at build
// time. A title can be searched without loading the graph. Answers are shown
// only after studyReading has verified both results against the live graph.
const explanations = new Map<string, Explanation>(Object.entries(notes.readings));
export function physicianExplanation(slug: string) {
  return explanations.get(slug);
}
export const physicianEdition = { date: notes.date, model: notes.model };

// Translate only the archived verbal classifications. Never infer benefit,
// significance or direction by parsing confidence intervals or raw numbers.
const meaning: Record<string, Wording> = {
  'higher estimate': {
    fr: 'Pour ce critère, la revue rapporte une valeur plus élevée que la référence utilisée.',
    en: 'For this measure, the review reports a higher value than the reference.',
  },
  'lower estimate': {
    fr: 'Pour ce critère, la revue rapporte une valeur plus faible que la référence utilisée.',
    en: 'For this measure, the review reports a lower value than the reference.',
  },
  'uncertain difference': {
    fr: 'Ces données ne permettent pas de conclure à une différence. Cela ne prouve pas que les résultats sont équivalents.',
    en: 'The data do not establish a difference. This does not mean the results are equivalent.',
  },
  'higher frequency': {
    fr: 'Ce résultat a été observé plus souvent que dans le groupe de comparaison.',
    en: 'This outcome was more common than in the comparison group.',
  },
  'lower frequency': {
    fr: 'Ce résultat a été observé moins souvent que dans le groupe de comparaison.',
    en: 'This outcome was less common than in the comparison group.',
  },
  'more frequent detection': {
    fr: 'Les chercheurs ont détecté ce signe plus souvent que dans le groupe de comparaison.',
    en: 'Researchers detected this finding more often than in the comparison group.',
  },
  'greater improvement': {
    fr: 'L’amélioration observée était plus importante que dans le groupe de comparaison.',
    en: 'The observed improvement was greater than in the comparison group.',
  },
};

export function comparisonText(study: Topic, lang: Language) {
  const match = study.answer.en.match(/^(.+?) — ([^.]+)\. (.+?) — ([^.]+)\.$/u);
  if (!match) return null;
  return study.results.map((pin, index) => {
    const label = pin.finding[lang].split(' · ')[0];
    const outcome = match[index * 2 + 1];
    const interpretation = meaning[match[index * 2 + 2]];
    if (!interpretation || !outcome.startsWith(pin.finding.en.split(' · ')[0])) {
      throw new Error('Unmatched comparison for ' + study.slug);
    }
    return { label, explanation: interpretation[lang], pin };
  });
}
