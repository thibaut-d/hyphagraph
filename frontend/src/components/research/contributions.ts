import type { Finding } from './comparison';
import { matchReports, reviewFor } from './reportMatches';

// Published figure rows, in plot order. Do not normalize subgroup weights,
// substitute Table 1 sample sizes for analysis counts or re-pool effects.
export interface PlotRow {
  label: string;
  ref?: number;
  weight: number;
  smd: number;
  lower: number;
  upper: number;
  arms?: [number, number];
  control?: string;
  // Possible Table 1 match, never a plot denominator.
  table?: [number, number, string];
}

export interface Plot {
  outcomeKey: string;
  kind: 'short' | 'duration' | 'network';
  pmid: string;
  figure: string;
  url: string;
  statistic: string;
  comparator: string;
  timeframe?: string;
  analysis?: string;
  outcome?: string;
  rows: PlotRow[];
}

// Jin et al., DOI 10.2147/JPR.S568235, p. 8, Figure 3A. Control labels
// from Table 1. Keep the plot's own arm sizes and citation numbers.
function jin(
  ref: number,
  label: string,
  arms: [number, number],
  control: string,
  weight: number,
  smd: number,
  lower: number,
  upper: number,
): PlotRow {
  return { ref, label, arms, control, weight, smd, lower, upper };
}
const shortTerm: Plot = {
  kind: 'short',
  outcomeKey: 'pain',
  pmid: '41919066',
  figure: '3A',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13033417/#f0003',
  statistic: 'SMD = -0.72, 95% CI: -1.02 to -0.41, P < 0.01',
  comparator: 'conventional treatment, with or without sham acupuncture',
  rows: [
    jin(68, 'Deluze 1992', [28, 27], 'electro', 6.6, -2.2, -2.88, -1.52),
    jin(57, 'Harris 2005', [22, 15], 'sham', 6.74, 0.12, -0.54, 0.77),
    jin(69, 'Martin 2006', [25, 24], 'electro', 7.31, -0.4, -0.97, 0.17),
    jin(59, 'Harris 2009', [10, 10], 'procedure', 5.43, -0.14, -1.02, 0.74),
    jin(70, 'Itoh 2010', [7, 6], 'none', 0.8, -6.74, -10.03, -3.45),
    jin(60, 'Hadianfard 2012', [15, 15], 'fluoxetine', 6.37, 0, -0.72, 0.72),
    jin(61, 'Casanueva 2014', [50, 50], 'usual', 8.32, -0.72, -1.12, -0.31),
    jin(62, 'Dias 2016', [5, 10], 'moxa', 4.28, -0.71, -1.83, 0.4),
    jin(63, 'Karatay 2018', [24, 25], 'sham', 6.99, -1.25, -1.87, -0.64),
    jin(64, 'Castro 2020', [37, 37], 'tens', 7.94, -0.62, -1.09, -0.15),
    jin(65, 'Schweiger 2020', [34, 21], 'migratens', 7.32, -0.8, -1.36, -0.23),
    jin(66, 'Garrido 2021', [34, 33], 'none', 7.8, -0.59, -1.08, -0.1),
    jin(71, 'Boggiss 2022', [10, 10], 'education', 4.77, -1.43, -2.43, -0.42),
    jin(67, 'Baelz 2023', [17, 15], 'sham', 6.4, -0.58, -1.29, 0.13),
    jin(72, 'Moreira 2023', [9, 9], 'education', 5.07, -0.56, -1.5, 0.39),
    jin(73, 'Murphy 2024', [33, 36], 'sham', 7.88, -0.36, -0.84, 0.12),
  ],
};

// Ye et al., supplementary figure 2, p. 3. No citations or arm counts in S2.
// Leave uncertain years unlinked. Author/year links are candidates only.
function ye(
  label: string,
  weight: number,
  smd: number,
  lower: number,
  upper: number,
  ref?: number,
): PlotRow {
  const entries: Record<number, [number, number, string]> = {
    13: [24, 25, 'sham'],
    14: [25, 24, 'sham'],
    15: [25, 25, 'sham'],
    16: [25, 25, 'sham'],
    20: [30, 30, 'amitriptyline'],
    21: [41, 41, 'prelamine'],
    22: [19, 19, 'amitriptyline'],
    23: [42, 39, 'amitriptyline'],
    24: [30, 30, 'ibuprofen'],
    25: [25, 25, 'amitriptyline'],
  };
  return { label, weight, smd, lower, upper, ref, table: ref ? entries[ref] : undefined };
}
function subgroup(timeframe: string, statistic: string, rows: PlotRow[]): Plot {
  return {
    kind: 'duration',
    outcomeKey: 'pain',
    pmid: '41625751',
    figure: 'S2',
    url: 'https://ndownloader.figshare.com/files/61456015#page=3',
    timeframe,
    statistic,
    rows,
    analysis: 'Treatment duration subgroup',
    outcome: 'Pain intensity',
    comparator: 'Mixed trial controls, including sham acupuncture, medication and no intervention',
  };
}
const plots: Plot[] = [
  shortTerm,
  subgroup('2–4 weeks', 'SMD −1.11; 95% CI: −1.34, −0.88; I2 = 31.6%', [
    ye('Karatay 2018', 5.49, -1.07, -1.67, -0.47, 13),
    ye('Martin 2006', 6.1, -0.51, -1.08, 0.06, 14),
    ye('Gong 2010', 6.85, -0.99, -1.53, -0.46, 20),
    ye('Wu 2022', 8.74, -1.28, -1.75, -0.8, 21),
    ye('Guo 2005', 3.67, -1.59, -2.33, -0.86, 22),
    ye('Liu 2002', 6.25, -1.35, -1.92, -0.79, 24),
  ]),
  subgroup('5–6 weeks', 'SMD −0.46; 95% CI: −0.77, −0.16; I2 = 0.0%', [
    ye('Garrido-Ardila 2020', 8.53, -0.3, -0.78, 0.18),
    ye('Yang 2015', 5.98, -0.77, -1.35, -0.19, 25),
    ye('Özaslan 2025', 6.43, -0.4, -0.95, 0.15),
  ]),
  subgroup('8–12 weeks', 'SMD −0.58; 95% CI: −0.80, −0.37; I2 = 46.5%', [
    ye('Ugurlu 2017', 5.93, -0.82, -1.39, -0.24, 15),
    ye('Assefi 2005', 6.42, -0.15, -0.71, 0.41, 16),
    ye('Vas 2015', 19.35, -0.78, -1.1, -0.47),
    ye('Wang 2004', 10.26, -0.35, -0.79, 0.09, 23),
  ]),
  {
    kind: 'network',
    outcomeKey: 'pain',
    pmid: '42620831',
    figure: '7',
    url: 'https://www.frontiersin.org/journals/neurology/articles/10.3389/fneur.2026.1869198/full#fig7',
    statistic: 'MD −1.79 (−4.10, 0.52); SUCRA 0.50; rank 7',
    outcome: 'Pain intensity',
    timeframe: 'Post-treatment, study-specific endpoints',
    analysis: 'Network estimate',
    comparator: 'Medication alone',
    rows: [],
  },
];

// Fail closed on a different finding, even within the same paper.
export function plotFor({ source, relation }: Finding) {
  const review = reviewFor(source.source_url);
  const scope = relation.scope;
  if (!review || !scope || source.statement_kind !== 'finding') return;
  for (const [role, slug] of Object.entries({
    agent: 'acupuncture',

    condition: 'fibromyalgia',
  })) {
    const matches = relation.roles.filter((r) => r.role_type === role);
    if (matches.length !== 1 || matches[0].entity_slug !== slug) return;
  }
  const targets = relation.roles.filter((r) => r.role_type === 'target');
  if (targets.length !== 1) return;
  return plots.find(
    (p) =>
      p.outcomeKey === targets[0].entity_slug &&
      p.pmid === review.pmid &&
      p.statistic === relation.evidence_context?.statistical_support &&
      p.comparator === scope.comparator &&
      p.timeframe === scope.timeframe &&
      p.analysis === scope['subgroup.analysis'] &&
      p.outcome === scope.outcome_measure,
  );
}

export function citationFor(plot: Plot, row: PlotRow) {
  return reviewFor('https://pubmed.ncbi.nlm.nih.gov/' + plot.pmid + '/')?.reports.find(
    (r) => r.ref === row.ref,
  );
}

export function candidates(a?: Plot, b?: Plot) {
  if (!a || !b || a.pmid === b.pmid || !a.rows.length || !b.rows.length) return;
  return a.rows.flatMap((left) => {
    const x = citationFor(a, left);
    return b.rows.flatMap((right) => {
      const y = citationFor(b, right);
      return x && y && matchReports(x, y) === 'shared' ? [{ left, right }] : [];
    });
  });
}
