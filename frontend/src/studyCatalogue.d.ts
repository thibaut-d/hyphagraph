declare module 'virtual:study-catalogue' {
  export const resultLinks: Record<string, {
    sourceId: string;
    revision: string;
    area: string;
    id: string;
  }>;
  export const topics: import('./components/research/studyReading').StudyEntry[];
  export const extended: Record<string, { fr: string; en: string; aliases: string }>;
  export const loaders: Record<
    number,
    () => Promise<{ default: import('./components/research/studyReading').StudyBatch }>
  >;
}
