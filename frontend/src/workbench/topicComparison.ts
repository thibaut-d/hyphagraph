import type { ConceptIndex, TopicComparison } from './model';

export function comparisonEntries(pack: TopicComparison, index: ConceptIndex) {
  return pack.entries.map((entry) => {
    const route = index.terms.find((term) => term.label === entry.topic);
    if (!route?.destination) throw new Error('Unresolved comparison destination: ' + entry.topic);
    return { ...entry, destination: route.destination };
  });
}

// The comparison owns its selection. A symptom query should never hide a condition.
export function initialTopics(pack: TopicComparison, search: string[]) {
  const available = pack.entries.map((entry) => entry.topic);
  const matched = available.filter((label) => search.includes(label));
  return matched.length >= 2 ? matched : available;
}

export function comparisonScope(pack: TopicComparison, selection: string[]) {
  const available = pack.entries.map((entry) => entry.topic);
  if (new Set(selection).size < 2 || selection.some((term) => !available.includes(term)))
    throw new Error('Select at least two comparison topics');
  const included = ({ topics }: { topics: string[] }) =>
    topics.every((term) => selection.includes(term));
  return {
    pairs: pack.pairs.filter(included),
    contrast: included(pack.contrast) ? pack.contrast : undefined,
    complete: available.every((term) => selection.includes(term)),
  };
}

// Show only the explicitly paired arms of a single study. A joint eligibility group
// cannot supply either of two separate comparison arms.
export function studyContrast({ study, topics, outcomes }: TopicComparison['contrast']) {
  const groups = topics.map((topic) => {
    const matches = study.groups.filter(
      (group) => group.subjects.length === 1 && group.subjects[0] === topic,
    );
    if (matches.length !== 1) throw new Error('A contrast requires a distinct arm for ' + topic);
    return matches[0];
  });
  return outcomes.map((term) => ({
    label: study.broader?.[term] ?? term,
    counts: groups.map((group) => {
      const finding = group.observations.find((item) => item.term === term);
      if (!finding || finding.count < 0 || finding.count > group.total || group.total <= 0)
        throw new Error('Missing or invalid count for ' + term);
      return { count: finding.count, total: group.total };
    }),
  }));
}
