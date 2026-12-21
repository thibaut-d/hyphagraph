import { sourceLabel } from './evidence';
import type { Corpus, Question, Source, TopicDossier, TopicComparison } from './model';
import { endpoint, resolvePath } from './readingPaths';
import type { useCopy } from './useCopy';

type Translate = ReturnType<typeof useCopy>['t'];

export function words(value: string) {
  return (
    value
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/œ/g, 'oe')
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

// Only complete, authored query phrases may surface an answer directly.
// Ignore word order, punctuation and accents, but never drop an unmatched term.
export function comparisonAnswers(pack: TopicComparison, value: string, t: Translate) {
  const tokens = words(value).sort().join(' ');
  if (!tokens) return [];
  return pack.pairs.filter(
    ({ highlight }) =>
      highlight &&
      [highlight.heading, ...highlight.queries].some(
        (key) => words(t(key)).sort().join(' ') === tokens,
      ),
  );
}

function contains(tokens: string[], fields: string[]) {
  const index = words(fields.join(' '));
  return tokens.length > 0 && tokens.every((token) => index.some((word) => word.startsWith(token)));
}

function citation(source: Source, t: Translate) {
  return [
    sourceLabel(source, t),
    source.publication?.authors ?? '',
    source.publication?.title ?? '',
    source.id,
  ];
}

// An incoming paper is discoverable in the workspace only. It must not
// affect the number of sources or the assertions in the current reading.
export function matchesIncoming(value: string, source: Source, t: Translate) {
  return contains(words(value), citation(source, t));
}

function matchQuestion(q: Question, tokens: string[], t: Translate) {
  const topic = [
    t(q.title),
    t(q.scope),
    t(q.definition),
    ...(q.background?.terms.flatMap((item) => [t(item.label), t(item.heading)]) ?? []),
    ...q.conditions.map((c) => t(c.name)),
    ...(q.series?.measures.map((m) => t(m.label)) ?? []),
  ];
  if (contains(tokens, topic)) return { question: q };

  // Match author, year and outcome on the same record. Joining all sources
  // would incorrectly match Zhang with another review's publication year.
  const guidance = q.brief?.guidance;
  if (
    guidance &&
    contains(tokens, [
      ...topic,
      ...citation(guidance.source, t),
      guidance.reference,
      guidance.reference.replace('.', ''),
    ])
  )
    return { question: q };

  const hits = q.assertions.filter((a) => {
    const branch = q.branches.find((item) => item.id === a.id);
    const group = q.reviewMap?.groups.find((item) => item.findings.includes(a.id));
    return contains(tokens, [
      ...topic,
      a.id,
      ...(a.source.publication ? citation(a.source, t) : []),
      ...(a.observation?.versions ?? []),
      ...(branch ? [t(branch.term.name)] : []),
      ...(branch?.detail ? [t(branch.detail.term.name)] : []),
      ...(group ? [t(group.label)] : []),
    ]);
  });
  if (!hits.length) return;
  const first = hits[0];
  const focus =
    q.reviewMap && hits.every((hit) => hit.source.id === first.source.id) ? first.id : undefined;
  return { question: q, focus };
}

export function questionSearch(corpus: Corpus, value: string, t: Translate) {
  const term = value.trim();
  const exactId = corpus.questions.find((q) =>
    q.assertions.some((a) => a.id === term.toUpperCase()),
  );
  if (exactId || !term)
    return { term, exactId, matches: exactId ? [exactId] : corpus.questions, focus: undefined };
  const tokens = words(term);
  const hits = corpus.questions.flatMap((q) => matchQuestion(q, tokens, t) ?? []);
  return {
    term,
    exactId,
    matches: hits.map((hit) => hit.question),
    focus: hits.length === 1 ? hits[0].focus : undefined,
  };
}

/** Return only editorial destinations that still exist in the active projection. */
export function dossierSearch(dossier: TopicDossier, value: string, t: Translate) {
  const tokens = words(value);
  const items = (dossier.access ?? []).filter(({ title, aliases, featured, target }) => {
    if (value.trim() ? !contains(tokens, [t(title), ...(aliases ? [t(aliases)] : [])]) : !featured)
      return false;
    if (target.kind === 'directory') return true;
    if (target.kind === 'symptom')
      return dossier.entries.some(
        (entry) =>
          'sections' in entry &&
          entry.question === target.guide &&
          entry.map?.topics.some((topic) => topic.label === target.topic),
      );
    const path = resolvePath(dossier, target.path);
    if (!path) return false;
    if (!target.group) return true;
    return path.guide.map?.network?.pairs.some(
      ([from, to]) =>
        from.article.question === endpoint(path).question && to.group?.label === target.group,
    );
  });
  // Put the precise article ahead of longer questions that also contain its name.
  const rank = (name: string) => (words(t(name)).join(' ').startsWith(tokens.join(' ')) ? 0 : 1);
  return tokens.length ? items.sort((a, b) => rank(a.title) - rank(b.title)) : items;
}
