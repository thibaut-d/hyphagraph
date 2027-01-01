import type { Language } from './discovery';
import { publicationUrl } from './readingTrail';
import { themesOf } from './practiceSubjects';

type Reference = {
  title: string;
  url: string;
  issuer?: string;
  edition: string | number;
  locator: string | Record<Language, string>;
  relation_id?: string;
  relation_revision_id?: string;
};
type Card = {
  area: string;
  id: string;
  question: Record<Language, string>;
  revision?: string;
  sources: Reference[];
};
type Citation = { card: Card; source: Reference; year: string; text: string };

export function words(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Only label explicit document types. A HAS host alone establishes neither authorship nor type.
function format(title: string, url: string) {
  const name = words(title + ' ' + new URL(url).pathname.split('/').pop());
  if (/\b(avis|cnedimts|commission de la transparence)\b/.test(name)) return 'opinion';
  if (/\b(argumentaire|rapport|synthese|evidence review)\b/.test(name)) return 'report';
  if (
    /\b(formulaire|questionnaire|grille|outil|fiche|aide au depistage|checklist|toolkit)\b/.test(
      name,
    )
  )
    return 'tool';
  if (/\b(recommandations?|guidelines?|guide|guidance|recommendations?|reco)\b/.test(name))
    return 'guide';
  if (/\b(notice|rcp|summary of product characteristics|product information)\b/.test(name))
    return 'medicine';
  return 'other';
}

export type DocumentGroup = {
  url: string;
  site: string;
  title: string;
  kind: ReturnType<typeof format>;
  citations: Citation[];
};
export function buildDocuments(cards: Card[]) {
  const groups = new Map<string, DocumentGroup>();
  let invalid = 0;
  for (const card of cards)
    for (const source of card.sources) {
      const link = publicationUrl(source.url);
      if (!link) {
        invalid++;
        continue;
      }
      // Group page fragments only. Preserve every original locator on the citation.
      const url = link.split('#')[0];
      const site = new URL(url).hostname.replace(/^www\./, '');
      let group = groups.get(url);
      if (!group) {
        group = { url, site, title: source.title, kind: format(source.title, url), citations: [] };
        groups.set(url, group);
      }
      const edition = String(source.edition);
      const year = /consultation|accessed/i.test(edition)
        ? ''
        : (edition.match(/\b(?:19|20)\d{2}\b/)?.[0] ?? '');
      const locator =
        typeof source.locator === 'string'
          ? source.locator
          : source.locator.fr + ' ' + source.locator.en;
      const text = words(
        [
          site,
          source.issuer,
          source.title,
          edition,
          locator,
          card.question.fr,
          card.question.en,
        ].join(' '),
      );
      group.citations.push({ card, source, year, text });
    }
  return { documents: [...groups.values()], invalid };
}

export function selectDocuments(documents: DocumentGroup[], params: URLSearchParams) {
  const [site, area, kind, year, query] = [
    'refSite',
    'refArea',
    'refKind',
    'refYear',
    'refSearch',
  ].map((k) => params.get(k) || '');
  const terms = words(query).split(' ').filter(Boolean);
  return documents
    .flatMap((doc) => {
      if ((site && site !== doc.site) || (kind && kind !== doc.kind)) return [];
      const citations = doc.citations.filter(
        (c) =>
          (!area || area === c.card.area || themesOf(c.card).includes(area)) &&
          (!year || year === c.year) &&
          terms.every((t) => c.text.includes(t)),
      );
      if (!citations.length) return [];
      const years = [...new Set(citations.map((c) => c.year).filter(Boolean))].sort().reverse();
      return [{ ...doc, citations, years }];
    })
    .sort(
      (a, b) =>
        Number(b.site === 'has-sante.fr') - Number(a.site === 'has-sante.fr') ||
        (b.years[0] ?? '').localeCompare(a.years[0] ?? '') ||
        a.title.localeCompare(b.title, 'fr'),
    );
}
