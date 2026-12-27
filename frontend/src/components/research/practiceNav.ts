import { discoveryPath, routes, tagged, type Language } from './discovery';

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

export function practicePath(area: string, facet: string, first?: string) {
  return discoveryPath(true, { area, goal: 'practice', facet, first });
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
