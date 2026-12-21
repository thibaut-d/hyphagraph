import { evidenceFor, type Brief, type Estimate, type Question, type Source } from './model';
import type { useCopy } from './useCopy';
import type { Translate } from './projection';

export const format = (n: number, lang: string) =>
  new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(n).replace('-', '−');

// The card and its reviewer must see exactly the same published result.
export function publishedBenefit(
  q: Question,
  brief: Brief,
  { t, lang }: ReturnType<typeof useCopy>,
) {
  const finding = evidenceFor(q, brief.benefitId!);
  const e = finding.estimate;
  if (
    !e ||
    e.unit !== 'centimetres' ||
    e.outcome !== 'intensity' ||
    e.value >= 0 ||
    e.comparator !== 'sham'
  )
    throw new Error('Review the clinical wording for ' + finding.id);
  return {
    finding,
    benefit: t(brief.benefit, { amount: new Intl.NumberFormat(lang).format(-e.value) }),
    limit: t(brief.limit, { certainty: t(finding.certainty).toLocaleLowerCase(lang) }),
    takeaway: brief.takeaway ? t(brief.takeaway) : '',
  };
}

export type DisputedCounts = Exclude<Estimate['studies'], number>;

export function countSections(counts: DisputedCounts) {
  return [
    {
      label: counts.textLabel ?? 'countText',
      url: counts.textUrl,
      count: counts.text,
      certainty: counts.textCertainty,
    },
    {
      label: counts.tableLabel ?? 'countTable',
      url: counts.tableUrl,
      count: counts.table,
      certainty: counts.tableCertainty,
    },
    ...(counts.plot ? [{ ...counts.plot, count: counts.plot.listed, certainty: undefined }] : []),
  ];
}

// Several locators within a publication still represent one documentary source.
export function publications(q: Question) {
  const sources = new Map<string, Source>();
  for (const { source } of q.assertions) {
    if (source.publication && !sources.has(source.id)) sources.set(source.id, source);
  }
  return [...sources.values()];
}

export function sourceLabel(source: Source, t: Translate) {
  const pub = source.publication;
  return pub
    ? [pub.jurisdiction === 'FR' && t('france'), t(pub.type), pub.issuer, pub.year]
        .filter(Boolean)
        .join(' · ')
    : source.citation;
}

// One common symmetric axis only when the outcome, unit and time point match.
export function sharedAxis(results: Estimate[]) {
  const [first] = results;
  if (
    results.length < 2 ||
    !results.every(
      (e) => e.outcome === first.outcome && e.unit === first.unit && e.time === first.time,
    )
  )
    return null;
  return Math.max(
    1,
    ...results.map((e) => Math.ceil(Math.max(Math.abs(e.lower), Math.abs(e.upper)))),
  );
}
