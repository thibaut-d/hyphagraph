import type { StudyReading } from './studyReading';

type Results = Extract<StudyReading, { stale: false }>['results'];

// A single article can report several outcomes at the same time. Only use
// existing, distinct captions. Never infer a subgroup from the effect size.
export function questionLabels(results: Results, lang: 'fr' | 'en', comparator: string) {
  const pins = results.map(({ pin }) => pin);
  const distinct = (values: string[]) => new Set(values).size === pins.length;
  if (distinct(pins.map((pin) => JSON.stringify([pin.pmid, pin.timeframe[lang]])))) return [];

  // The curated format is “caption · estimate”. Never shorten free text.
  const captions = pins.map((pin) => {
    const [caption, estimate] = pin.finding[lang].split(' · ');
    return estimate && caption.length <= 60 ? caption : '';
  });
  if (captions.every(Boolean) && distinct(captions)) return captions;
  const comparisons = pins.map((pin) => pin.comparator[lang]);
  if (distinct(comparisons)) return comparisons.map((value) => comparator + ' ' + value);
  return pins.map((pin, index) => index + 1 + ' · ' + pin.locator[lang]);
}
