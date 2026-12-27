declare module 'virtual:study-catalogue' {
  export const topics: import('./components/research/studyReading').StudyEntry[];
  export const extended: Record<string, { fr: string; en: string; aliases: string }>;
  export const loaders: Record<
    number,
    () => Promise<{ default: import('./components/research/studyReading').StudyBatch }>
  >;
}
