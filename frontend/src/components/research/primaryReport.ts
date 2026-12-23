import type { Plot, PlotRow } from './contributions';
import { citationFor } from './contributions';

type Arms = readonly [number, number];
type Measure = { means: Arms; deviations: Arms };

interface PrimaryReport {
  id: 'karatay' | 'martin';
  pmid: string;
  doi: string;
  table: number;
  page: number;
  arms: Arms;
  baseline: Measure;
  end: Measure;
  month: Measure;
  // Changes and SDs printed by Jin, Figure 3A, not primary endpoint SDs.
  jin: Measure;
}

// Intervention first, control second. Values are the original rounded table entries.
const reports: PrimaryReport[] = [
  {
    id: 'karatay',
    pmid: '29220534',
    doi: '10.1093/pm/pnx263',
    table: 1,
    page: 620,
    arms: [24, 25],
    baseline: { means: [8.1, 7.73], deviations: [2.52, 1.98] },
    end: { means: [4.7, 6.74], deviations: [2.53, 2.08] },
    month: { means: [4.11, 6.86], deviations: [2.46, 2.68] },
    jin: { means: [-3.99, -0.87], deviations: [2.49, 2.41] },
  },
  {
    id: 'martin',
    pmid: '16770975',
    doi: '10.4065/81.6.749',
    table: 3,
    page: 755,
    arms: [25, 24],
    baseline: { means: [6.2, 6.5], deviations: [2.2, 1.8] },
    end: { means: [4.9, 5.6], deviations: [2.6, 2.3] },
    month: { means: [4.7, 5.9], deviations: [2.4, 2.3] },
    jin: { means: [-1.5, -0.6], deviations: [2.31, 2.1] },
  },
];

export function primaryCheck(a: Plot, left: PlotRow, b: Plot, right: PlotRow) {
  const sources = [
    { plot: a, row: left },
    { plot: b, row: right },
  ];
  const jin = sources.find((s) => s.plot.kind === 'short' && s.plot.pmid === '41919066');
  const ye = sources.find(
    (s) =>
      s.plot.kind === 'duration' && s.plot.pmid === '41625751' && s.plot.timeframe === '2–4 weeks',
  );
  if (!jin || !ye || !sources.every((s) => s.plot.rows.includes(s.row))) return;
  const report = reports.find((r) =>
    sources.every(({ plot, row }) => {
      const ref = citationFor(plot, row);
      const arms = row.arms ?? row.table;
      return (
        ref?.pmid === r.pmid &&
        ref.doi === r.doi &&
        arms?.[0] === r.arms[0] &&
        arms[1] === r.arms[1]
      );
    }),
  );
  if (!report) return;
  return { report, jin, ye };
}

export type TrialCheck = NonNullable<ReturnType<typeof primaryCheck>>;
export type Visit = 'end' | 'month';

function standardized([n, m]: Arms, { means: [x, y], deviations: [s, t] }: Measure) {
  const pooled = Math.sqrt(((n - 1) * s * s + (m - 1) * t * t) / (n + m - 2));
  return (x - y) / pooled;
}

function checkEstimate(value: number, published: number) {
  return { value, published, agrees: value.toFixed(2) === published.toFixed(2) };
}

// A numerical sensitivity check only. No causal inference or new pooled estimate.
export function checkVisit({ report, jin, ye }: TrialCheck, visit: Visit) {
  const values = report[visit];
  const changes = values.means.map((x, i) => x - report.baseline.means[i]);
  const matchesInputs = changes.every((v, i) => v.toFixed(2) === report.jin.means[i].toFixed(2));
  const [n, m] = report.arms;
  // Approximate Hedges correction. Never transfer Jin's change SDs to a different visit.
  const g = matchesInputs
    ? standardized(report.arms, report.jin) * (1 - 3 / (4 * (n + m) - 9))
    : undefined;
  return {
    changes,
    jin: g === undefined ? undefined : checkEstimate(g, jin.row.smd),
    ye: checkEstimate(standardized(report.arms, values), ye.row.smd),
  };
}
