import type { Assertion, Corpus, Policy, PolicyResult, Source, WorkbenchProvider } from './model';
import { manualResearchPassages, researchQuestions } from './research';
import { fibromyalgiaGuidelineUrl } from './fibromyalgiaDossier';
import { classifierQuestion, li } from './benchmarks';

const pathwayPage = (page: number) =>
  'https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=' +
  page;
const referral: Source = {
  id: 'HAS-path-2024',
  page: 6,
  publication: {
    type: 'carePathway',
    issuer: 'Haute Autorité de santé (HAS)',
    title: 'Parcours de santé d’une personne présentant une douleur chronique',
    year: 2024,
    jurisdiction: 'FR',
  },
  citation: 'HAS · France · Parcours douleur chronique · 2024 · p. 6',
  language: 'fr',
  url: pathwayPage(6),
  excerpt:
    'Pour les douleurs rebelles, résistant aux traitements bien conduits en niveau 1, le médecin peut requérir le niveau 2',
};
const manualReferral = { ...referral, citation: 'HAS · France · 2024 · p. 6' };
const fibromyalgia = (page: number, excerpt: string): Source & { url: string } => ({
  id: 'HAS-FM-2025',
  page,
  publication: {
    type: 'guideline',
    issuer: 'Haute Autorité de santé (HAS)',
    title: 'Fibromyalgie de l’adulte : conduite diagnostique et stratégie thérapeutique',
    year: 2025,
    jurisdiction: 'FR',
  },
  citation: 'HAS · France · Fibromyalgie de l’adulte · 2025 · p. ' + page,
  language: 'fr',
  excerpt,
  url: fibromyalgiaGuidelineUrl(page),
});
const professionalAgreement = {
  ...fibromyalgia(5, 'reposent sur un accord professionnel (AE)'),
  locator: 'professionalBasis',
};
const diagnosticStep = fibromyalgia(
  7,
  'Si FIRST négatif ou douteux : poursuivre la démarche diagnostique.',
);
const synthetic = (id: string, excerpt: string): Source => ({
  id,
  citation: 'SIM · ' + id,
  language: 'en',
  excerpt,
});

// These are supplied verdicts for bounded scenarios, never an implementation of eligibility rules.
const include = (reason: string): PolicyResult => ({ status: 'include', reason });
const hold = (reason: string): PolicyResult => ({ status: 'hold', reason });
const exclude = (reason: string): PolicyResult => ({ status: 'exclude', reason });
const draft = (strict: PolicyResult): Policy => ({
  allEvidence: include('traceable'),
  approvedOnly: strict,
});
const pathPolicy = draft(hold('unknownGrade'));
const aePolicy = draft(hold('aeHeld'));
const trials = draft(exclude('isolated'));
const defaults = {
  grade: 'ungraded',
  methods: 'notAssessed',
  certainty: 'na',
  review: 'draft',
  fidelity: 'located',
};
const path = { ...defaults, source: referral, policy: pathPolicy };
const screen = { ...defaults, grade: 'ae', policy: aePolicy };
const trial = {
  ...defaults,
  kind: 'finding',
  grade: 'na',
  policy: trials,
  certainty: 'notAssessed',
  fidelity: 'synthetic',
} as const;
const a = synthetic('Study-A', 'Outcome X improved compared with the control at 12 weeks.');
const b = synthetic('Study-B', 'Outcome X worsened compared with the same control at 12 weeks.');
const trialRows: Assertion[] = [
  { ...trial, id: 'T1', source: a, statement: 'positive', direction: 'supports', weight: 0.8 },
  {
    ...trial,
    id: 'T2',
    source: a,
    statement: 'repeat',
    direction: 'supports',
    weight: 0,
    duplicateOf: 'T1',
  },
  { ...trial, id: 'T3', source: b, statement: 'negative', direction: 'contradicts', weight: 0.4 },
];

const corpus: Corpus = {
  // A fixed source tray. No candidates, extracted labels or prior readings.
  manualPassages: [
    {
      ...manualReferral,
      passageId: 'HAS-path-2024-p6-a',
      locator: 'networkFirstPassage',
      glossary: {
        entries: [
          { role: 'levelOne', name: 'authorPrimaryCare' },
          { role: 'levelTwo', name: 'authorSpecialistCare' },
        ],
        locator: 'authorLevelLocator',
        url: pathwayPage(3),
      },
    },
    {
      ...manualReferral,
      passageId: 'HAS-path-2024-p6-b',
      locator: 'networkNextPassage',
      excerpt:
        'soit une SDC de proximité, soit un service hospitalier de spécialité selon le type de douleur, respectivement […] formulaire de demande […] lettre de liaison.',
      glossary: {
        entries: [{ role: 'networkAcronym', name: 'networkExpansion' }],
        locator: 'networkDefinition',
        url: pathwayPage(6),
      },
    },
    diagnosticStep,
    li,
    ...manualResearchPassages,
  ],
  snapshot: 'Pain-18A',
  updated: '2026-12-18',
  policyVersion: 'pilot.2',
  questions: [
    {
      key: 'referral',
      catalogueGroup: 'homeHealth',
      notificationTitle: 'nfReferral',
      title: 'qReferral',
      scope: 'painScope',
      summary: 'referralLead',
      definition: 'painDefinition',
      background: {
        title: 'careLevels',
        terms: [
          { label: 'levelOne', heading: 'communityCare', body: 'communityRole' },
          { label: 'levelTwo', heading: 'specialistCare', body: 'specialistRole' },
          { label: 'levelThree', heading: 'centreExpertise', body: 'centreRole' },
        ],
        citation: 'levelsSource',
        url: pathwayPage(2),
        caseTitle: 'referralCase',
        caseDescription: 'firstAssessment',
        treatmentContext: 'priorTreatment',
        conclusion: 'specialistAdvice',
        qualification: 'adequacyLimit',
        diagram: { citation: 'referralDiagram', url: pathwayPage(8) },
        choiceTitle: 'referralChoices',
      },
      limits: 'urgent',
      missing: 'missingType',
      conditions: [
        { role: 'context', name: 'adequate' },
        { role: 'condition', name: 'resistant' },
      ],
      operator: 'and',
      predicate: 'permission',
      junction: 'or',
      agreement: 'single',
      branches: [
        {
          term: { role: 'optionA', name: 'local' },
          id: 'R17',
          explanation: { body: 'localRole', citation: 'localSource', url: pathwayPage(6) },
          detail: { id: 'R19', term: { role: 'document', name: 'form' } },
        },
        {
          term: { role: 'optionB', name: 'hospital' },
          id: 'R17',
          explanation: { body: 'hospitalRole', citation: 'hospitalSource', url: pathwayPage(7) },
          detail: { id: 'R18', term: { role: 'document', name: 'letter' } },
        },
      ],
      assertions: [
        { ...path, id: 'R17', kind: 'recommendation', statement: 'mayRefer' },
        {
          ...path,
          id: 'R19',
          kind: 'step',
          statement: 'localForm',
          source: { ...referral, excerpt: 'formulaire de demande pour un avis' },
        },
        {
          ...path,
          id: 'R18',
          kind: 'step',
          statement: 'hospitalLetter',
          source: { ...referral, excerpt: 'lettre de liaison' },
        },
      ],
    },
    {
      key: 'screening',
      catalogueGroup: 'homeHealth',
      notificationTitle: 'nfFirst',
      subscriptionTopics: ['fibromyalgia'],
      title: 'qScreen',
      scope: 'fmScope',
      summary: 'screeningOnly',
      definition: 'firstDefinition',
      interpretation: { basisId: 'F5' },
      limits: 'firstLimit',
      missing: 'missingResult',
      conditions: [
        { role: 'context', name: 'primary' },
        { role: 'instrument', name: 'first' },
      ],
      operator: 'and',
      predicate: 'screeningAid',
      junction: 'or',
      agreement: 'single',
      branches: [
        {
          term: { role: 'caseA', name: 'positiveScreen' },
          criterion: 'firstPositive',
          id: 'F6',
          detail: { term: { role: 'interpretation', name: 'suspicion' }, id: 'F6' },
        },
        {
          term: { role: 'caseB', name: 'uncertainScreen' },
          criterion: 'firstNegative',
          id: 'F7',
          detail: { term: { role: 'interpretation', name: 'continue' }, id: 'F7' },
        },
      ],
      assertions: [
        {
          ...screen,
          id: 'F6',
          kind: 'criterion',
          statement: 'screeningOnly',
          source: {
            ...fibromyalgia(9, 'une aide au dépistage de la fibromyalgie'),
            locator: 'firstReference',
          },
        },
        {
          ...screen,
          id: 'F7',
          kind: 'step',
          statement: 'continue',
          source: diagnosticStep,
        },
        {
          ...screen,
          id: 'F5',
          kind: 'definition',
          statement: 'ae',
          source: professionalAgreement,
        },
      ],
    },
    { ...classifierQuestion, catalogueGroup: 'homeAI' },
    ...researchQuestions(
      {
        pending: draft(hold('noGuidance')),
        low: draft(exclude('lowCertainty')),
        overlap: draft(hold('overlapHeld')),
        unreviewed: draft(hold('outcomeHeld')),
        ungraded: draft(hold('subgroupHeld')),
      },
      fibromyalgia,
      professionalAgreement,
    ).map((q) => ({ ...q, catalogueGroup: 'homeHealth' })),
    {
      key: 'conflict',
      catalogueGroup: 'homeDemonstrations',
      title: 'qConflict',
      scope: 'trialScope',
      summary: 'conflictSummary',
      definition: 'trialDefinition',
      limits: 'trialLimit',
      missing: 'missingProtocol',
      conditions: [
        { role: 'intervention', name: 'protocol' },
        { role: 'comparator', name: 'control' },
      ],
      operator: 'context',
      predicate: 'effect',
      junction: 'conflict',
      synthetic: true,
      calculation: 'formula',
      agreement: 'disputed',
      branches: [
        { id: 'T1', term: { role: 'studyA', name: 'positive' } },
        { id: 'T3', term: { role: 'studyB', name: 'negative' } },
      ],
      assertions: trialRows,
    },
    {
      key: 'control',
      catalogueGroup: 'homeDemonstrations',
      title: 'qControl',
      scope: 'testScope',
      summary: 'controlSummary',
      definition: 'controlDefinition',
      limits: 'controlLimit',
      missing: 'missingVersion',
      conditions: [{ role: 'context', name: 'testProtocol' }],
      operator: 'context',
      predicate: 'allowed',
      junction: 'step',
      synthetic: true,
      agreement: 'single',
      branches: [{ id: 'C1', term: { role: 'step', name: 'testAction' } }],
      assertions: [
        {
          ...defaults,
          id: 'C1',
          source: synthetic(
            'Committee-C',
            'The fictional protocol permits recording field Z after checkpoint A.',
          ),
          grade: 'gradeB',
          fidelity: 'synthetic',
          review: 'approvedSim',
          statement: 'controlSummary',
          kind: 'recommendation',
          policy: {
            allEvidence: include('traceable'),
            approvedOnly: include('testApproved'),
          },
        },
      ],
    },
  ],
  pairs: [
    {
      id: 'F6',
      match: 'divergent',
      human: 'suspicion',
      machine: 'falseConfirmation',
      reference: 'screeningOnly',
      critical: true,
      fault: true,
    },
    {
      id: 'R17',
      match: 'partial',
      human: 'local',
      machine: 'both',
      reference: 'both',
      branches: [
        { name: 'local', arms: ['H0', 'A0', 'R'] },
        { name: 'hospital', arms: ['A0', 'R'] },
      ],
    },
    { id: 'R18', match: 'machineOnly', machine: 'hospitalLetter', reference: 'hospitalLetter' },
    { id: 'R19', match: 'humanOnly', human: 'localForm', reference: 'localForm' },
    { id: 'E1', match: 'unknown', human: 'quality', machine: 'hrql', reference: 'hrqlResult' },
    { id: 'F5', match: 'exact', human: 'ae', machine: 'ae', reference: 'ae' },
    { id: 'F7', match: 'gap', reference: 'continue', critical: true },
  ],
};
export const mockWorkbench: WorkbenchProvider = { load: async () => corpus };
