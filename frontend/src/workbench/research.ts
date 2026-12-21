import { fibromyalgiaDossier } from './fibromyalgiaDossier';
import { europeanAcupuncture } from './fibromyalgiaPerspectives';
import type {
  Assertion,
  Estimate,
  Policy,
  Publication,
  Question,
  Source,
  Report,
  ReviewMap,
} from './model';

function article(
  id: string,
  issuer: string,
  title: string,
  year: number,
  pmc: string,
  type: Publication['type'] = 'metaAnalysis',
) {
  const publication: Publication = {
    issuer,
    title,
    year,
    type,
    jurisdiction: null,
  };
  return (locator: string, excerpt: string): Source => ({
    id,
    publication,
    locator,
    language: 'en',
    excerpt,
    citation: issuer + ' · ' + year + ' · ' + id,
    url:
      'https://pmc.ncbi.nlm.nih.gov/articles/' + pmc + '/#:~:text=' + encodeURIComponent(excerpt),
  });
}

const bidonde = article(
  'PMID-28636204',
  'Bidonde et al. · Cochrane',
  'Aerobic exercise training for adults with fibromyalgia',
  2017,
  'PMC6481524',
);
const hayden = article(
  'CD009790',
  'Hayden et al. · Cochrane',
  'Exercise therapy for chronic low back pain',
  2021,
  'PMC8477273',
);
const deare = article(
  'PMID-23728665',
  'Deare et al. · Cochrane',
  'Acupuncture for treating fibromyalgia',
  2013,
  'PMC4105202',
);
const zhang = article(
  'PMID-30787631',
  'Zhang et al. · Journal of Pain Research',
  'Acupuncture therapy for fibromyalgia: a systematic review and meta-analysis of randomized controlled trials',
  2019,
  'PMC6365227',
);
const araya = article(
  'PMID-39165909',
  'Araya-Quintanilla et al. · Therapeutic Advances in Musculoskeletal Disease',
  'Effects of acupuncture versus placebo on clinical status and potential specific effects in Fibromyalgia: an umbrella review of 11 meta-analyses',
  2024,
  'PMC11334136',
  'umbrellaReview',
);
const arayaPdf = 'https://journals.sagepub.com/doi/pdf/10.1177/1759720X241271775#page=';

// Original excerpts only. The manual editor never receives a suggested reading.
export const manualResearchPassages: Source[] = [
  {
    ...deare(
      'dearePain',
      'no statistically significant difference between the groups in reducing pain (standardised mean difference (SMD) −0.14; 95% CI −0.53 to 0.25',
    ),
    passageId: 'PMID-23728665-analysis-2.1',
    citation: 'Deare et al. · 2013',
  },
  {
    ...zhang(
      'manualAbstractResults',
      'acupuncture was significantly better than sham acupuncture for relieving pain (MD =−1.04, 95% CI [−1.70, −0.38]',
    ),
    passageId: 'PMID-30787631-abstract-results',
    citation: 'Zhang et al. · 2019',
  },
  {
    ...araya(
      'manualAbstractConclusion',
      'the certainty of evidence was low to very low; its effects are not clinically important',
    ),
    passageId: 'PMID-39165909-abstract-conclusion',
    citation: 'Araya-Quintanilla et al. · 2024',
  },
  {
    ...araya('countText', 'Data from eight randomized clinical trials'),
    passageId: 'PMID-39165909-pain-text',
    page: 6,
    columns: 'pairTextContext',
    url: arayaPdf + '6',
    citation: 'Araya-Quintanilla · 2024 · p. 6',
  },
  {
    ...araya('countTable', '9'),
    passageId: 'PMID-39165909-pain-table',
    page: 12,
    columns: 'pairTableContext',
    url: arayaPdf + '12',
    citation: 'Araya-Quintanilla · 2024 · p. 12',
  },
];

// Each pair of counts comes from the named pain analysis, not trial enrolment.
const report = (pmid: string, author: string, year: number, result?: string): Report => ({
  pmid,
  author,
  year,
  result,
});
const row = (report: Report, intervention: number, control: number) => ({
  report,
  intervention,
  control,
});
const assefi = {
  ...report('15998750', 'Assefi', 2005, 'assefiFinding'),
  comparisonNote: 'assefiArms',
};
const deluze = report('1477566', 'Deluze', 1992);
const harris = report('16131290', 'Harris', 2005);
const martin = report('16770975', 'Martin', 2006);
export const vas = report('26879181', 'Vas', 2016, 'vasFinding');
const ugurlu = report('28371571', 'Uğurlu', 2017);
const karatay = report('29220534', 'Karatay', 2018);
const harris2009 = report('19501658', 'Harris', 2009);
const harte = report('24761170', 'Harte', 2013);
const stival = report('25458024', 'Stival', 2014);
const painReports: ReviewMap = {
  // Public abstract fragments checked against the local 21 December snapshot.
  // The missing subgroup is in the article, outside this abstract-only extract.
  sample: {
    pair: [
      {
        assertion: 'AC1',
        sourceId: 'PMID-23728665',
        revision: 'b2b31036-25e3-4238-ab66-e64108bd0f50',
        excerpt: 'the effect of acupuncture does not differ from sham acupuncture in reducing pain',
      },
      {
        assertion: 'AC2',
        sourceId: 'PMID-30787631',
        revision: '672d6384-0de0-4091-a7e7-50ed3461d8fd',
        excerpt: 'acupuncture was significantly better than sham acupuncture for relieving pain',
      },
    ],
    shared: assefi,
    held: {
      ...report('36011540', 'Valera-Calero', 2022),
      revision: 'aabb6c5e-85d5-4ee2-a6d7-795b38bc4633',
      relation: '189904ad-8a1d-4beb-b03e-f6f938146e77',
      assertion:
        'In a systematic review, acupuncture generally improved pain in patients with fibromyalgia.',
      excerpt: 'In general, both interventions improved pain',
      gap: 'sampleGap',
      check: 'sampleCheck',
      locator: 'sampleLocator',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9408486/#ijerph-19-09904-f002',
    },
  },
  // Deare 2.9, 2.7 and 2.2, Zhang 3C and 3D. No baseline arm counts transfer.
  bibliography: {
    AC4: [assefi, harris, martin],
    AC5: [assefi, deluze, martin],
    AC6: [vas, ugurlu, karatay, martin],
    AC7: [assefi, martin],
    AC8: [vas, karatay, martin],
  },
  groups: [
    {
      label: 'intensity',
      headline: 'painHeadline',
      rationale: 'whyPain',
      note: 'acuLimit',
      findings: ['AC1', 'AC2', 'AC3'],
    },
    {
      label: 'fatigueLevel',
      headline: 'fatigueHeadline',
      rationale: 'whyFatigue',
      note: 'fatigueNote',
      findings: ['AC4'],
    },
    {
      label: 'sleepQuality',
      headline: 'sleepHeadline',
      rationale: 'whySleep',
      note: 'sleepNote',
      findings: ['AC5'],
    },
    {
      label: 'lifeQuality',
      headline: 'fiqHeadline',
      rationale: 'whyLife',
      note: 'fiqNote',
      findings: ['AC6'],
    },
    {
      label: 'laterPain',
      headline: 'laterHeadline',
      rationale: 'whyLater',
      note: 'laterNote',
      findings: ['AC7', 'AC8'],
    },
    {
      label: 'harmsOutcome',
      headline: 'harmsHeadline',
      rationale: 'whyHarms',
      note: 'harmsNote',
      findings: ['AC9'],
    },
  ],
  context: [
    { role: 'pathology', name: 'fibromyalgia' },
    { role: 'population', name: 'adults' },
  ],
  analyses: [
    {
      assertion: 'AC1',
      author: 'Deare',
      year: 2013,
      locator: 'analysis21',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4105202/#:~:text=286%20participants%20were%20in%20this%20category',
      rows: [
        row(assefi, 25, 71),
        row(deluze, 28, 27),
        row(harris, 29, 27),
        row(martin, 25, 24),
        row(report('18311814', 'Harris', 2008), 4, 6),
        row(harris2009, 10, 10),
      ],
    },
    {
      assertion: 'AC2',
      author: 'Zhang',
      year: 2019,
      locator: 'figure3A',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6365227/#f3-jpr-12-527',
      rows: [
        row(assefi, 21, 22),
        row(deluze, 28, 27),
        row(harris, 22, 15),
        row(martin, 25, 24),
        row(harte, 22, 28),
        row(karatay, 24, 25),
        row(stival, 21, 15),
        row(ugurlu, 25, 25),
        row(vas, 78, 81),
      ],
    },
  ],
  // Zheng and Zhou, Figure 3A only. B and C regroup the same papers.
  overlapRoster: {
    author: 'Zheng',
    year: 2022,
    locator: 'figure3A',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8820460/pdf/#page=9',
    review: {
      interval: { unit: 'standardDeviations', value: -0.42, lower: -0.66, upper: -0.17 },
      i2: 58,
      assessedBy: 'AC3', // Araya-Quintanilla et al., Table 2, review-level inclusion only.
    },
    rows: [
      row(deluze, 28, 27),
      row(martin, 25, 24),
      {
        report: { doi: '10.1002/art.41620', author: 'Mawla', year: 2021 },
        intervention: 35,
        control: 37,
        detail: {
          contrast: 'deltaMawla',
          table: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8820460/pdf/#page=6',
          interval: { unit: 'standardDeviations', value: -0.22, lower: -0.69, upper: 0.24 },
        },
      },
      row(assefi, 25, 71),
      row(harris, 29, 27),
      row(harris2009, 10, 10),
      row(harte, 22, 28),
      row(karatay, 24, 25),
      {
        report: { doi: '10.1300/J425v03n01_05', author: 'Sprott', year: 1998 },
        intervention: 10,
        control: 10,
        detail: {
          contrast: 'deltaSprott',
          table: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8820460/pdf/#page=5',
          interval: { unit: 'standardDeviations', value: -0.38, lower: -1.27, upper: 0.5 },
        },
      },
      row(stival, 21, 15),
      row(ugurlu, 25, 25),
      row(vas, 80, 82),
    ],
  },
  overview: {
    assertion: 'AC3',
    locator: 'overviewTable',
    url: arayaPdf + '10',
    interpretation: {
      early: {
        passageId: 'PMID-39165909-pain-early-S3',
        weeks: 4,
        url: arayaPdf + '6',
        interval: { unit: 'centimetres', value: -0.84, lower: -1.85, upper: 0.17 },
      },
      threshold: {
        value: 2,
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11334136/#:~:text=The%20minimal%20clinical%20important%20difference',
      },
    },
  },
};

function finding(
  id: string,
  source: Source,
  statement: string,
  certainty: string,
  policy: Policy,
  estimate: Estimate,
): Assertion {
  return {
    id,
    source,
    kind: 'finding',
    statement,
    certainty,
    policy,
    estimate,
    methods: 'notAssessed',
    grade: 'na',
    review: 'draft',
    fidelity: 'located',
  };
}

export function researchQuestions(
  policy: Record<'pending' | 'low' | 'overlap' | 'ungraded' | 'unreviewed', Policy>,
  fibromyalgia: (page: number, excerpt: string) => Source & { url: string },
  professionalAgreement: Source,
): Question[] {
  return [
    {
      key: 'exercise',
      subscriptionTopics: ['fibromyalgia'],
      notificationTitle: 'subExercise',
      title: 'qExercise',
      scope: 'exerciseScope',
      summary: 'reviewSummary',
      definition: 'reviewDefinition',
      limits: 'reviewLimit',
      missing: 'missingProtocol',
      comparison: 'byOutcome',
      brief: {
        position: 'activityPosition',
        scope: 'activityFit',
        benefit: 'activityBenefit',
        reductionId: 'E2',
        limit: 'activityLimit',
        guidance: {
          reference: 'R.30–32',
          source: fibromyalgia(16, 'En première ligne : de l’activité physique'),
        },
        detail: {
          title: 'adaptedTitle',
          body: 'adaptedCriteria',
          citation: 'adaptedSource',
          url: fibromyalgia(17, 'Toute prescription d’APA').url,
        },
        checks: ['checkActivity', 'checkCertainty'],
      },
      conditions: [
        { role: 'intervention', name: 'aerobic' },
        { role: 'comparator', name: 'noExercise' },
      ],
      operator: 'context',
      predicate: 'reported',
      junction: 'outcomes',
      agreement: 'singleReview',
      branches: [
        {
          id: 'E1',
          term: { name: 'hrql', role: 'outcome' },
        },
        {
          id: 'E2',
          term: { name: 'intensity', role: 'outcome' },
        },
      ],
      assertions: [
        finding(
          'E1',
          bidonde('bidondeLife', 'MD ‐7.89, 95% confidence interval (CI) ‐13.23 to ‐2.55'),
          'hrqlResult',
          'moderate',
          policy.pending,
          {
            outcome: 'hrql',
            comparator: 'noExercise',
            time: 'programEnd',
            unit: 'points100',
            value: -7.89,
            lower: -13.23,
            upper: -2.55,
            studies: 5,
            participants: 372,
            i2: 58,
          },
        ),
        finding(
          'E2',
          bidonde('bidondePain', 'MD ‐11.06, 95% CI ‐18.34 to ‐3.77'),
          'painResult',
          'low',
          policy.low,
          {
            outcome: 'intensity',
            comparator: 'noExercise',
            time: 'programEnd',
            unit: 'points100',
            value: -11.06,
            lower: -18.34,
            upper: -3.77,
            studies: 6,
            participants: 351,
            i2: 59,
          },
        ),
      ],
    },
    {
      key: 'backPain',
      title: 'qBack',
      scope: 'backScope',
      summary: 'backSummary',
      definition: 'backIntro',
      limits: 'backLimit',
      missing: 'missingProtocol',
      comparison: 'byComparator',
      brief: {
        position: 'backPosition',
        scope: 'backFit',
        benefit: 'backBenefit',
        reductionId: 'LB1',
        limit: 'backCaution',
        checks: ['checkControl', 'checkThreshold'],
      },
      agreement: 'differentControls',
      conditions: [
        { role: 'intervention', name: 'backExercise' },
        { role: 'outcome', name: 'intensity' },
      ],
      operator: 'context',
      predicate: 'reported',
      junction: 'comparators',
      branches: [
        { id: 'LB1', term: { role: 'comparator', name: 'education' } },
        { id: 'LB2', term: { role: 'comparator', name: 'manualTherapy' } },
      ],
      assertions: [
        finding(
          'LB1',
          hayden('haydenEducation', 'education comparisons (MD ‐12.2, 95% CI ‐19.4 to ‐5.0'),
          'educationResult',
          'subgroupUnknown',
          policy.ungraded,
          {
            outcome: 'intensity',
            comparator: 'education',
            time: 'earliest',
            unit: 'points100',
            value: -12.2,
            lower: -19.4,
            upper: -5,
            studies: 20,
            participants: 2039,
            i2: 94,
          },
        ),
        finding(
          'LB2',
          hayden('haydenManual', 'manual therapy comparisons (MD 1.0, 95% CI ‐3.1 to 5.1'),
          'manualResult',
          'subgroupUnknown',
          policy.ungraded,
          {
            outcome: 'intensity',
            comparator: 'manualTherapy',
            time: 'earliest',
            unit: 'points100',
            value: 1,
            lower: -3.1,
            upper: 5.1,
            studies: 12,
            participants: 1632,
            i2: 74,
          },
        ),
      ],
    },
    {
      key: 'acupuncture',
      notificationTitle: 'nfPain',
      subscriptionTopics: ['fibromyalgia', 'acupuncture'],
      dossier: fibromyalgiaDossier,
      suggestedSearch: 'acupuncture',
      title: 'qAcupuncture',
      scope: 'acupunctureScope',
      definition: 'acuIntro',
      summary: 'acuSummary',
      limits: 'acuLimit',
      missing: 'missingProtocol',
      comparison: 'byReview',
      reviewMap: painReports,
      // These are simulated readings of the existing findings. AC9 deliberately changes
      // the interval interpretation in the proposed draft, never in the published data.
      draftReview: {
        id: 'acu-readings-01',
        items: [
          {
            id: 'AC1',
            match: 'exact',
            human: 'deareResult',
            machine: 'deareResult',
            reference: 'deareResult',
            explanation: 'samePainReading',
          },
          {
            id: 'AC2',
            match: 'partial',
            human: 'zhangResult',
            machine: 'briefPainReading',
            reference: 'zhangResult',
            explanation: 'missingVariability',
          },
          {
            id: 'AC3',
            match: 'partial',
            human: 'averagePainReading',
            machine: 'qualifiedPainReading',
            reference: 'qualifiedPainReading',
            explanation: 'missingCertainty',
          },
          {
            id: 'AC4',
            match: 'exact',
            human: 'fatigueReading',
            machine: 'fatigueReading',
            reference: 'fatigueReading',
            explanation: 'sameFatigueReading',
          },
          { id: 'AC5', match: 'gap', reference: 'sleepReading', explanation: 'sleepOmitted' },
          {
            id: 'AC6',
            match: 'unknown',
            human: 'impactScaleReading',
            machine: 'qualityReading',
            reference: 'impactScaleReading',
            explanation: 'checkInstrument',
          },
          {
            id: 'AC7',
            match: 'humanOnly',
            human: 'followDeare',
            reference: 'followDeare',
            explanation: 'onlyManualFollow',
          },
          {
            id: 'AC8',
            match: 'machineOnly',
            machine: 'followZhang',
            reference: 'followZhang',
            explanation: 'onlyAutomaticFollow',
          },
          {
            id: 'AC9',
            match: 'divergent',
            human: 'equalRiskPossible',
            machine: 'injectedIntervalError',
            reference: 'harmsReading',
            explanation: 'intervalMismatch',
            critical: true,
            fault: true,
          },
        ],
      },
      brief: {
        position: 'acuPosition',
        scope: 'acuFit',
        takeaway: 'acuTakeaway',
        benefit: 'acuBenefit',
        benefitId: 'AC3',
        limit: 'acuCaution',
        targets: [
          { id: 'AC9', section: 'safety', example: 'riskExample' },
          { id: 'AC5', section: 'additional', example: 'sleepExample' },
          {
            id: 'AC8',
            section: 'benefit',
            example: 'followZhang',
            qualifier: 'followUpCertainty',
            context: { id: 'AC7', note: 'followUpContext' },
          },
        ],
        safety: {
          body: 'acuSafety',
          citation: 'acuSafetySource',
          url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6365227/#:~:text=Six%20studies%20reported%20no%20serious%20adverse%20events',
        },
        guidance: {
          entryLabel: 'homeAuthority',
          reference: 'R.106',
          basis: professionalAgreement,
          otherPosition: europeanAcupuncture,
          source: fibromyalgia(
            30,
            'il n’est pas possible de recommander l’acupuncture dans la fibromyalgie.',
          ),
        },
        related: { key: 'exercise', label: 'activityAlternative', position: 'activityPosition' },
        checks: ['checkIndication', 'checkUnits', 'checkOverlap'],
      },
      agreement: 'overlappingReviews',
      conditions: [
        { role: 'intervention', name: 'acupuncture' },
        { role: 'comparator', name: 'sham' },
      ],
      operator: 'context',
      predicate: 'intensity',
      junction: 'reviews',
      branches: [
        { id: 'AC1', term: { role: 'publication', name: 'deare' } },
        { id: 'AC2', term: { role: 'publication', name: 'zhang' } },
        { id: 'AC3', term: { role: 'umbrellaReview', name: 'araya' } },
        { id: 'AC4', term: { role: 'publication', name: 'deare' } },
        { id: 'AC5', term: { role: 'publication', name: 'deare' } },
        { id: 'AC6', term: { role: 'publication', name: 'zhang' } },
        { id: 'AC7', term: { role: 'publication', name: 'deare' } },
        { id: 'AC8', term: { role: 'publication', name: 'zhang' } },
        { id: 'AC9', term: { role: 'publication', name: 'deare' } },
      ],
      assertions: [
        finding(
          'AC1',
          deare('dearePain', 'standardised mean difference (SMD) −0.14; 95% CI −0.53 to 0.25'),
          'deareResult',
          'moderate',
          policy.overlap,
          {
            outcome: 'intensity',
            comparator: 'sham',
            time: 'upToMonth',
            unit: 'standardDeviations',
            value: -0.14,
            lower: -0.53,
            upper: 0.25,
            studies: 6,
            participants: 286,
            i2: 54,
          },
        ),
        finding(
          'AC2',
          zhang('zhangPain', 'MD =−1.04, 95% CI [−1.70, –0.38]'),
          'zhangResult',
          'moderate',
          policy.overlap,
          {
            outcome: 'intensity',
            comparator: 'sham',
            time: 'postTreatment',
            unit: 'centimetres',
            value: -1.04,
            lower: -1.7,
            upper: -0.38,
            studies: 9,
            participants: 528,
            i2: 78,
          },
        ),
        finding(
          'AC3',
          araya(
            'arayaPain',
            'There was a very low quality of evidence according to the GRADE rating',
          ),
          'arayaResult',
          'veryLow',
          policy.overlap,
          {
            outcome: 'intensity',
            comparator: 'sham',
            time: 'mixedFollowUp',
            unit: 'centimetres',
            value: -1.13,
            lower: -2.09,
            upper: -0.17,
            studies: { text: 8, table: 9, textUrl: arayaPdf + '6', tableUrl: arayaPdf + '12' },
            participants: 529,
          },
        ),
        finding(
          'AC4',
          deare('analysis29', 'SMD −0.10; 95% CI −0.81 to 0.61'),
          'fatigueReading',
          'moderate',
          policy.unreviewed,
          {
            outcome: 'fatigueLevel',
            comparator: 'sham',
            time: 'upToMonth',
            unit: 'standardDeviations',
            value: -0.1,
            lower: -0.81,
            upper: 0.61,
            studies: 3,
            participants: 201,
            i2: 82,
          },
        ),
        finding(
          'AC5',
          deare('analysis27', 'SMD 0.16; 95% CI −0.29 to 0.61'),
          'sleepReading',
          'moderate',
          policy.unreviewed,
          {
            outcome: 'sleepQuality',
            comparator: 'sham',
            time: 'upToMonth',
            unit: 'standardDeviations',
            value: 0.16,
            lower: -0.29,
            upper: 0.61,
            studies: 3,
            participants: 200,
            i2: 56,
          },
        ),
        finding(
          'AC6',
          zhang('figure3C', 'MD =−13.39, 95% CI [−21.69, –5.10]'),
          'fiqReading',
          'low',
          policy.low,
          {
            outcome: 'lifeQuality',
            comparator: 'sham',
            time: 'postTreatment',
            unit: 'fiqPoints',
            value: -13.39,
            lower: -21.69,
            upper: -5.1,
            studies: 4,
            participants: 307,
            i2: 82,
          },
        ),
        finding(
          'AC7',
          deare('analysis22', 'SMD −0.12; 95% CI −0.52 to 0.28'),
          'followDeare',
          'notAssessed',
          policy.unreviewed,
          {
            outcome: 'intensity',
            comparator: 'sham',
            time: 'upToSevenMonths',
            unit: 'standardDeviations',
            value: -0.12,
            lower: -0.52,
            upper: 0.28,
            studies: 2,
            participants: 145,
            i2: 20,
          },
        ),
        finding(
          'AC8',
          zhang('figure3D', 'MD =−1.58, 95% CI [−2.72, –0.44]'),
          'followZhang',
          'low',
          policy.low,
          {
            outcome: 'intensity',
            comparator: 'sham',
            time: 'beyondThreeMonths',
            unit: 'centimetres',
            value: -1.58,
            lower: -2.72,
            upper: -0.44,
            studies: 3,
            participants: 251,
            i2: 67,
          },
        ),
        finding(
          'AC9',
          {
            ...deare('analysis213', 'RR 0.44 (95% CI 0.12 to 1.63)'),
            url: 'https://pubmed.ncbi.nlm.nih.gov/23728665/',
          },
          'harmsReading',
          'disputedGrade',
          policy.unreviewed,
          {
            outcome: 'harmsOutcome',
            comparator: 'sham',
            time: 'trialPeriod',
            unit: 'riskRatio',
            value: 0.44,
            lower: 0.12,
            upper: 1.63,
            participants: 289,
            i2: 67,
            studies: {
              text: 3,
              table: 5,
              textUrl: 'https://pubmed.ncbi.nlm.nih.gov/23728665/',
              tableUrl:
                'https://accurateclinic.com/wp-content/uploads/2025/07/Acupuncture-for-treating-fibromyalgia-2014.pdf#page=98',
              textCertainty: 'low',
              tableCertainty: 'moderate',
              plot: {
                label: 'harmsPlot',
                url: 'https://lauracinca.com/wp-content/uploads/2023/01/acupuntura-para-fibromialgia.pdf#page=73',
                listed: 6,
                nonEstimable: 3,
              },
              textLabel: 'reviewAbstract',
              tableLabel: 'harmsTable',
            },
          },
        ),
      ],
    },
  ];
}
