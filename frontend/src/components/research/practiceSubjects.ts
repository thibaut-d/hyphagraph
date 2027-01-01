import { discoveryPath } from './discovery';
import { commonArea } from './practiceNav';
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
  const origin = practiceSubject(params.get('subject'));
  if (origin?.questions.includes(question)) return origin;
  if (params.get('area') === commonArea) return;
  return subjects.find((subject) => subject.questions.includes(question));
}
