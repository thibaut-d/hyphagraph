import { areas, discoveryPath, routes, tagged, type Language } from './discovery';

export const needs = [
  {
    id: 'assess',
    fr: 'Évaluer la situation',
    en: 'Assess the patient',
    hint: {
      fr: 'Signes à rechercher et examens utiles',
      en: 'Symptoms, examination and investigations',
    },
  },
  {
    id: 'treat',
    fr: 'Choisir un traitement',
    en: 'Choose a treatment',
    hint: { fr: 'Bénéfices attendus et précautions', en: 'Expected benefits and precautions' },
  },
  {
    id: 'adapt',
    fr: 'Adapter et suivre',
    en: 'Adjust care and follow up',
    hint: { fr: 'Tolérance, objectifs et réévaluation', en: 'Tolerance, goals and reassessment' },
  },
  {
    id: 'refer',
    fr: 'Quand orienter ?',
    en: 'When to refer',
    hint: {
      fr: 'Situations urgentes et avis spécialisés',
      en: 'Urgent care and specialist advice',
    },
  },
];

export const exerciseId = 'fibromyalgia-exercise';

const existing: Record<string, string> = {
  assessment: 'assess',
  referral: 'refer',
  'follow-up': 'adapt',
};

// Several questions support more than one consultation task. The source
// record and its original navigation remain unchanged.
const also: Record<string, string[]> = {
  'migraine-consider-prevention': ['treat'],
  'fibromyalgia-medicine-review': ['adapt'],
  'consultation-fibromyalgia-self-hypnosis': ['treat'],
  'consultation-hip-exercise': ['treat'],
  'arthritis-back-pain': ['refer'],
  'back-pain-return-to-work': ['refer'],
  'fibromyalgia-care-priorities': ['treat'],
  'fibromyalgia-psychological-support': ['treat'],
  'migraine-aura-pattern': ['assess'],
  'endometriosis-scan-consent': ['assess'],
  'arthritis-peripheral-signs': ['assess'],
  'back-pain-neck-urgent': ['assess'],
  'chronic-pain-opioids-taper': ['treat'],
  'regional-pain-work-plan': ['refer'],
  'regional-pain-care-while-waiting': ['refer'],
  'pelvic-urgent-lower-pain': ['assess'],
  'migraine-aura-contraception': ['assess'],
  'chronic-pain-medicines-check': ['adapt'],
  'fatigue-immobility-checks': ['adapt'],
};
export function tasksFor(c: { id: string; need: string }) {
  return [existing[c.need] ?? c.need, ...(also[c.id] ?? [])];
}

export function areaLabel(area: string, lang: Language) {
  return (
    areas[area]?.[lang] ??
    (lang === 'fr' ? 'Douleur chronique et autres situations' : 'Chronic pain and other conditions')
  );
}

export function practicePath(area: string, facet: string, first?: string) {
  return discoveryPath(true, { area, goal: 'practice', facet, first });
}

// Keep the clinical shortcut independent of the study catalogue.
export const commonArea = 'chronic-pain';
export function clinicalAreaPath(area: string) {
  return area === commonArea ? practicePath(area, '') : discoveryPath(true, { area });
}

// A general graph and a specific study can share a slug. Only translate the
// overview itself, never a question, result, node, filter or catalogue entry.
export function clinicalPathFromOverview(params: URLSearchParams) {
  const topic = params.get('topic');
  if (!topic) return;
  for (const key of params.keys()) {
    if (!['topic', 'mode', 'area', 'goal', 'first', 'view'].includes(key)) return;
  }
  if (params.has('goal') && params.get('goal') !== 'graph') return;
  const view = params.get('view');
  if (view && view !== 'graph' && view !== 'list') return;
  const area = Object.keys(areas).find((key) => areas[key].topic === topic);
  if (area && (!params.has('area') || params.get('area') === area)) return clinicalAreaPath(area);
}

// Links into the scientific catalogue keep their exact study. Offer a route
// back to the broader clinical topic even when the link has no discovery state.
export function studyPracticeLink(slug: string, lang: Language) {
  const { area, facet } = tagged({ slug });
  const exercise =
    area === 'fibromyalgia' &&
    (facet === 'exercise' || routes.find((route) => route.id === exerciseId)?.slugs.includes(slug));
  return exercise
    ? {
        to: practicePath(area, exerciseId),
        label:
          lang === 'fr'
            ? 'Exercice et fibromyalgie en consultation'
            : 'Exercise and fibromyalgia in clinical practice',
      }
    : {
        to: discoveryPath(true, { area }),
        label:
          lang === 'fr'
            ? 'Questions de consultation sur ce thème'
            : 'Clinical questions on this topic',
      };
}
