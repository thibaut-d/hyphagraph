import { loadStudy, studyTopics as index } from '../studyReading';

// Eager access is confined to tests. Exercise each real lazy loader including
// the compilation identity check shared with direct topic navigation.
export const studies = await Promise.all(index().map(loadStudy));
export function studyFor(slug: string, entity: string) {
  return studies.find((s) => s.slug === slug && s.entity === entity);
}
export function studyTopics() {
  return studies;
}
