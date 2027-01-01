import { discoveryPath, type Language } from './discovery';
import { areaLabel, commonArea } from './practiceNav';
import subjects from './practiceSubjects.json';

// Navigation only. The cards keep their area, wording and fingerprint, and one
// card can appear under several subjects, such as opioids and cancer.
export const practiceSubjects = subjects;
export type PracticeSubject = (typeof subjects)[number];

export function practiceSubject(id: string | null | undefined) {
  return subjects.find((subject) => subject.id === id);
}

export function subjectPath(subject: PracticeSubject, need?: string) {
  return discoveryPath(true, {
    area: commonArea,
    goal: 'practice',
    facet: need,
    subject: subject.id,
  });
}

// Follow the list the reader came from, including the full theme on older
// links. Otherwise use the first subject that contains the card.
export function subjectOf(question: string, list?: string) {
  const params = new URLSearchParams(list);
  const origin = practiceSubject(
    params.get('subject') ?? params.get('clinicalTheme') ?? params.get('refArea'),
  );
  if (origin?.questions.includes(question)) return origin;
  if (params.get('area') === commonArea) return;
  return subjects.find((subject) => subject.questions.includes(question));
}

// Labels and filters name the subjects of a card in the common area, and the
// area of any other card. The common area stays a valid filter in older links.
export function themesOf(card: { id: string; area: string }) {
  if (card.area !== commonArea) return [card.area];
  return subjects.filter((s) => s.questions.includes(card.id)).map((s) => s.id);
}

export function themeLabel(theme: string, lang: Language) {
  return practiceSubject(theme)?.[lang] ?? areaLabel(theme, lang);
}

export function cardThemeLabel(
  card: { id: string; area: string },
  lang: Language,
  selected?: string | null,
) {
  const themes = themesOf(card);
  return themeLabel(themes.find((theme) => theme === selected) ?? themes[0] ?? card.area, lang);
}
