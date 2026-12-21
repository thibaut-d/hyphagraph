import type { ConceptIndex, ConceptStudy, StudyConnection } from './model';
import { words } from './questionSearch';

const normalized = (value: string) => words(value).join(' ');

// Seed only an unambiguous term. In particular, never turn an arbitrary
// sentence into a set of symptoms by silently discarding words.
export function conceptQuery(index: ConceptIndex, value: string, t: (key: string) => string) {
  const selected = new Set<string>();
  const unmatched: string[] = [];
  const parts = value
    .split(/[+,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const part of parts) {
    const hits = index.terms.filter(({ label, aliases }) => {
      const names = [t(label), ...(aliases ? t(aliases).split('|') : [])];
      return names.some((name) => normalized(name) === normalized(part));
    });
    if (hits.length === 1) selected.add(hits[0].label);
    else unmatched.push(part);
  }
  return {
    terms: [...selected],
    unmatched,
    combined: parts.length > 1 && selected.size > 0,
    ready: selected.size >= 2 && !unmatched.length,
  };
}

export function scope(study: ConceptStudy, term: string) {
  if (study.reported.includes(term)) return 'reported';
  if (study.broader?.[term]) return 'broader';
  return 'outside';
}

// Project only authored observations. Co-occurring index terms never create edges.
export function observationTopics(index: ConceptIndex, terms: string[]) {
  const branches = index.studies.flatMap((study) =>
    study.groups.map((group) => ({
      study,
      group,
      findings: group.observations.filter(({ term }) => terms.includes(term)),
    })),
  );
  return index.terms.flatMap(({ label, destination }) => {
    const groups = branches.filter(
      ({ group, findings }) => group.subjects.includes(label) && findings.length > 0,
    );
    if (!groups.length) return [];
    const gaps = terms.filter(
      (term) =>
        !groups.some(
          ({ study, group, findings }) =>
            group.subjects.includes(term) ||
            (scope(study, term) === 'reported' &&
              findings.some((finding) => finding.term === term)),
        ),
    );
    return [{ label, destination, groups, gaps, requested: terms.includes(label) }];
  });
}

export type ObservationTopic = ReturnType<typeof observationTopics>[number];

export function topicForStudy(topics: ObservationTopic[], study: ConceptStudy, preferred?: string) {
  const matches = topics.filter((topic) => topic.groups.some((group) => group.study === study));
  return (
    matches.find((topic) => topic.label === preferred) ??
    matches.find((topic) => topic.requested) ??
    matches[0]
  );
}

// A shared search term is not a reason to assert a link between topics.
export function topicLink(from: ObservationTopic | undefined, to: ObservationTopic) {
  if (!from || from === to) return;
  return [...from.groups, ...to.groups].find(({ study }) => {
    const pair = study.topicLink?.subjects;
    return pair?.includes(from.label) && pair.includes(to.label);
  })?.study.topicLink?.reason;
}

export function compareStudies(index: ConceptIndex, selection: string[]) {
  const terms = index.terms.map((term) => term.label).filter((key) => selection.includes(key));
  if (terms.length < 2 || selection.some((term) => !terms.includes(term)))
    throw new Error('Choose at least two indexed concepts');
  const columns = index.studies.map((study) => {
    const cells = terms.map((term) => scope(study, term));
    const exact = cells.filter((s) => s === 'reported').length;
    const related = cells.filter((s) => s === 'broader').length;
    return { study, cells, exact, related };
  });
  const complete = columns.filter((column) => column.exact === terms.length);
  // Start with the broadest coverage. Preserve editorial order on ties.
  // This changes only the initial selection, never the order or evidence.
  const first = [...columns].sort((a, b) => b.exact - a.exact || b.related - a.related)[0].study;
  const connections = index.connections.filter((connection) =>
    connection.sides.every((study) => sideTerms(connection, study, terms).length > 0),
  );
  return { terms, columns, complete, first, connections, topics: observationTopics(index, terms) };
}

export function sideTerms(connection: StudyConnection, study: ConceptStudy, terms: string[]) {
  return terms.filter((term) => term !== connection.via && scope(study, term) !== 'outside');
}
