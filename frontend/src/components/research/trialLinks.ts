import type { TrialHit } from '../../api/researchQuestions';
import { citationLink, type Pair } from './bibliography';
import { matchIdentifiers } from './reportMatches';

// Search the union, not only the intersection. Each edge needs one exact,
// unambiguous identifier match in the corresponding bibliography.
export function trialLinks(pair: NonNullable<Pair>, reports: TrialHit[], focus: string | null) {
  return reports.flatMap((report) => {
    const links = [pair.a, pair.b].flatMap((review, index) => {
      const matches = review.entries.filter((c) => matchIdentifiers(report, c).sameId);
      if (matches.length !== 1 || matchIdentifiers(report, matches[0]).conflict) return [];
      const entry = matches[0];
      return [{ index, entry, url: citationLink(review.url, entry), table: review.url }];
    });
    if (!links.length) return [];
    const entry = links[0].entry;
    const focused =
      links.length === 2 &&
      pair.shared.some((m) => m.key === focus && m.a === links[0].entry && m.b === links[1].entry);
    return [
      {
        report,
        links,
        focused,
        label: [entry.surname ?? report.pmid, entry.year].filter(Boolean).join(' · '),
      },
    ];
  });
}
export type LinkedTrial = ReturnType<typeof trialLinks>[number];
