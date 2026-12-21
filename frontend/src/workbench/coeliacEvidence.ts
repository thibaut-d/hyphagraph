import type { DossierArticle, DossierLink, TopicDossier } from './model';
import type { CoverageFile } from './coverageFile';

export const direct = ['lang', 'brannagan'] as const;
export type PaperId = (typeof direct)[number];
export type GapFile = CoverageFile<PaperId>;
export const emptyFile: GapFile = { stage: 'idle', selected: [], origin: [], history: [] };
export function coeliacPath(file: GapFile) {
  return [...file.origin, 'sfnCeliac'];
}
export const reportSource = {
  label: 'sfnScopeSource',
  url: 'https://www.ccjm.org/content/ccjom/85/10/801.full.pdf#page=5',
  language: 'en' as const,
};

type Reading = DossierArticle['readings'][number];
export const studies: Record<PaperId, Reading> = {
  lang: {
    heading: 'gapCross',
    text: 'gapLang',
    note: 'gapLangLimit',
    citation: 'Lang · 2026',
    url: 'https://www.frontiersin.org/journals/neurology/articles/10.3389/fneur.2026.1858125/full',
    language: 'en',
  },
  brannagan: {
    heading: 'gapSeries',
    text: 'gapBrannagan',
    note: 'gapSeriesLimit',
    citation: 'Brannagan · 2005',
    url: 'https://pubmed.ncbi.nlm.nih.gov/16216941/',
    language: 'en',
  },
};
export const indirect: Reading = {
  heading: 'gapContext',
  text: 'gapRegistry',
  note: 'gapRegistryLimit',
  citation: 'Thawani · 2015',
  url: 'https://pubmed.ncbi.nlm.nih.gov/25962148/',
  language: 'en',
};

export function coeliacArticle(file: GapFile): DossierArticle {
  if (!file.selected.length) throw new Error('Cannot draft an association without a direct source');
  return {
    question: 'sfnCeliac',
    subtitle: 'gapContextLabel',
    summary: file.selected.includes('lang') ? 'gapWording' : 'gapBiopsyOnly',
    readings: file.selected.map((id) => studies[id]),
  };
}

// Apply only to this fixture. Preserve endpoint identity for existing reading
// paths and the shared group object for all members of the same category.
export function projectCoverage(dossier: TopicDossier, file: GapFile): TopicDossier {
  if (file.stage !== 'applied' || dossier.title !== 'fmTitle') return dossier;
  const entries = dossier.entries.map((entry) => {
    if (!('sections' in entry) || entry.question !== file.origin[0]) return entry;
    const network = entry.map?.network;
    if (!entry.map || !network) throw new Error('Missing differential network');
    const original = network.pairs.find(([, to]) =>
      to.group?.coverage?.topics.includes('sfnCeliac'),
    )?.[1].group;
    const associated = network.pairs.find(
      ([from, to]) => from.article.question === 'dgFibres' && to.group?.label === 'sfnAssociated',
    );
    if (!original?.coverage || !associated)
      throw new Error('Missing coverage comparison or target group');
    const group = {
      ...original,
      coverage: {
        ...original.coverage,
        topics: original.coverage.topics.filter((topic) => topic !== 'sfnCeliac'),
        reportable: false,
        introduction: 'gapRemaining',
        note: 'gapRemainingNote',
      },
    };
    // Once sources differ across members, show provenance per article instead of
    // suggesting that the original cohort studied the new link.
    const associationGroup = {
      label: associated[1].group!.label,
      summary: associated[1].group!.summary,
    };
    const pairs = network.pairs.map(([from, to]): [DossierLink, DossierLink] => [
      from,
      to.group === original
        ? { ...to, group }
        : to.group === associated[1].group
          ? { ...to, group: associationGroup }
          : to,
    ]);
    pairs.splice(network.pairs.indexOf(associated), 0, [
      { ...associated[0], teaser: 'gapBack' },
      {
        ...associated[1],
        group: associationGroup,
        article: coeliacArticle(file),
        teaser: 'gapTeaser',
      },
    ]);
    return { ...entry, map: { ...entry.map, network: { ...network, pairs } } };
  });
  return { ...dossier, entries };
}
