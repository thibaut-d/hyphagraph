import map from './discoveryMap.json';
import facets from './discoveryFacets.json';
import groups from './discoveryGroups.json';
import { studyTopics, type StudyEntry } from './studyReading';

export type Language = 'fr' | 'en';
type Label = Record<Language, string>;
type Area = Label & { topic: string; graphLabel?: Label };

export const areas: Record<string, Area> = {
  fibromyalgia: { fr: 'Fibromyalgie', en: 'Fibromyalgia', topic: 'fibromyalgia' },
  migraine: { fr: 'Migraine', en: 'Migraine', topic: 'migraine' },
  'back-pain': {
    fr: 'Douleurs du dos et du cou',
    en: 'Back and neck pain',
    topic: 'chronic-low-back-pain',
    graphLabel: { fr: 'Lombalgie chronique', en: 'Chronic low back pain' },
  },
  endometriosis: {
    fr: 'Endométriose, fertilité et grossesse',
    en: 'Endometriosis, fertility and pregnancy',
    topic: 'endometriosis',
    graphLabel: { fr: 'Endométriose', en: 'Endometriosis' },
  },
  bowel: {
    fr: 'Troubles intestinaux',
    en: 'Bowel disorders',
    topic: 'irritable-bowel-syndrome',
    graphLabel: { fr: 'Syndrome de l’intestin irritable', en: 'Irritable bowel syndrome' },
  },
  arthritis: {
    fr: 'Spondyloarthrites',
    en: 'Spondyloarthritis',
    topic: 'axial-spondyloarthritis',
    graphLabel: { fr: 'Spondyloarthrite axiale', en: 'Axial spondyloarthritis' },
  },
  jaw: {
    fr: 'Douleurs de la mâchoire',
    en: 'Jaw pain',
    topic: 'temporomandibular-disorder',
    graphLabel: { fr: 'Troubles temporomandibulaires', en: 'Temporomandibular disorders' },
  },
  pelvic: {
    fr: 'Douleurs pelviennes et urinaires',
    en: 'Pelvic and urinary pain',
    topic: 'chronic-prostatitis-chronic-pelvic-pain-syndrome',
    graphLabel: {
      fr: 'Prostatite et douleur pelvienne chroniques',
      en: 'Chronic prostatitis and pelvic pain',
    },
  },
  fatigue: {
    fr: 'Fatigue chronique et EM/SFC',
    en: 'Chronic fatigue and ME/CFS',
    topic: 'myalgic-encephalomyelitis-chronic-fatigue-syndrome',
    graphLabel: { fr: 'EM/SFC', en: 'ME/CFS' },
  },
  'chronic-pain': {
    fr: 'Douleur chronique et autres situations',
    en: 'Chronic pain and other conditions',
    topic: 'chronic-pain',
    graphLabel: { fr: 'Douleur chronique', en: 'Chronic pain' },
  },
  'regional-pain': {
    fr: 'Syndrome douloureux régional complexe',
    en: 'Complex regional pain syndrome',
    topic: 'complex-regional-pain-syndrome',
  },
};

export const goals = ['treatments', 'impact', 'risks', 'understanding'] as const;
export type Goal = (typeof goals)[number];
export type GoalLabels = Record<Goal, [string, string]>;
export const facetNames: Record<string, Label> = facets;
export type RouteQuestion = Label & { id: string; area: string; slugs: string[] };
export const routes: RouteQuestion[] = groups;

type Selection = {
  area?: string;
  goal?: string;
  facet?: string;
  first?: string;
  subject?: string;
};

// Historical research links omit the mode. Tracking or language parameters
// alone do not describe a reading, so the visitor's home setting applies.
const readingKeys = [
  'mode',
  'topic',
  'q',
  'area',
  'goal',
  'facet',
  'catalog',
  'care',
  'published',
  'review',
  'prepare',
];

export function needsHomeReading(params: URLSearchParams) {
  return !readingKeys.some((key) => params.has(key));
}

// Returning to the Researcher home must stay distinct from starting a visit.
export function readingDestination(params: URLSearchParams) {
  if (!needsHomeReading(params)) return params;
  const next = new URLSearchParams(params);
  next.set('mode', 'research');
  return next;
}

export function discoveryPath(physician: boolean, selection: Selection = {}, topic?: string) {
  const params = new URLSearchParams();
  if (physician) params.set('mode', 'physician');
  if (topic) params.set('topic', topic);
  for (const key of ['area', 'goal', 'facet', 'first', 'subject'] as const) {
    const value = selection[key];
    if (value) params.set(key, value);
  }
  return '/?' + readingDestination(params);
}

export function tagged(entry: Pick<StudyEntry, 'slug'>) {
  const index: Record<string, string[]> = map;
  const [area, goal, facet] = index[entry.slug];
  return { area, goal, facet };
}

// These are navigation choices. Only a study can supply a result.
export function discoveryView(params: URLSearchParams) {
  const area = params.get('area') ?? '';
  const goal = params.get('goal') ?? '';
  const facet = params.get('facet') ?? '';
  const needFirst = params.get('first') === 'need' || (!area && !!goal);
  const knownGoal = goals.find((key) => key === goal);
  const graph = goal === 'graph';
  const guidance = goal === 'guidance';
  const validArea = Object.prototype.hasOwnProperty.call(areas, area);
  const special = graph || guidance;
  const route = routes.find((item) => item.area === area && item.id === facet && !goal);
  const items = studyTopics().filter((entry) => {
    const tags = tagged(entry);
    return (!area || tags.area === area) && (!knownGoal || tags.goal === goal);
  });
  const facets = new Map<string, number>();
  const byGoal = new Map<string, number>();
  const byArea = new Map<string, number>();
  for (const entry of items) {
    const tag = tagged(entry);
    for (const [counts, key] of [
      [facets, tag.facet],
      [byGoal, tag.goal],
      [byArea, tag.area],
    ] as const) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const invalid = !!(
    (area && !validArea) ||
    (goal && !knownGoal && !special && goal !== 'all') ||
    (goal === 'all' && !area) ||
    (special && area) ||
    !items.length ||
    (facet && !route && (!area || !goal || (facet !== 'all' && !facets.has(facet))))
  );
  const results = route
    ? route.slugs.map((slug) => items.find((e) => e.slug === slug)!)
    : facet && facet !== 'all'
      ? items.filter((entry) => tagged(entry).facet === facet)
      : items;
  return {
    area,
    goal,
    knownGoal,
    facet,
    needFirst,
    graph,
    guidance,
    route,
    byArea,
    byGoal,
    facets,
    results,
    invalid,
  };
}
