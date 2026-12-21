import type { DossierAccess } from './model';

// These are editorial entry points. Resolve every route against the current
// projection before offering it, including changes made in the workshop.
const root = ['dgOpen', 'dgFibres'];

export const fibromyalgiaAccess: DossierAccess[] = [
  { title: 'fmTitle', category: 'lookupCondition', featured: true, target: { kind: 'directory' } },
  {
    title: 'lookupBurning',
    category: 'lookupSymptom',
    aliases: 'lookupBurningWords',
    featured: true,
    target: { kind: 'symptom', guide: 'dgOpen', topic: 'dxBurning', summary: 'lookupBurningScope' },
  },
  {
    title: 'lookupIV',
    category: 'lookupTreatment',
    aliases: 'lookupIVWords',
    featured: true,
    target: { kind: 'article', path: [...root, 'sfnIg'] },
  },
  {
    title: 'dgFibres',
    category: 'lookupCondition',
    aliases: 'lookupFibreWords',
    target: { kind: 'article', path: root },
  },
  {
    title: 'lookupAssociated',
    category: 'lookupQuestion',
    aliases: 'lookupAssociationWords',
    featured: true,
    target: { kind: 'article', path: root, group: 'sfnAssociated' },
  },
  ...[
    'sfnSjo',
    'sfnSarco',
    'sfnCeliac',
    'sfnPre',
    'sfnB12',
    'sfnDiabetes',
    'sfnTs',
    'sfnPain',
    'sfnLac',
  ].map(
    (title): DossierAccess => ({
      title,
      category: 'dgFibres',
      target: { kind: 'article', path: [...root, title] },
    }),
  ),
];
