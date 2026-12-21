import type { Source } from './model';
import type { CardDecision } from './cardDecisions';
import {
  cleanContext,
  matchContext,
  matchingRule,
  priority,
  type StudyContext,
} from './manualMatching';

export type ManualPassage =
  | { origin: 'library'; source: Source }
  | { origin: 'author'; reference: string; locator: string; url: string; excerpt: string };

export function isReviewPassage(p?: ManualPassage) {
  const type = p?.origin === 'library' && p.source.publication?.type;
  return type === 'metaAnalysis' || type === 'umbrellaReview';
}

export interface ManualLink {
  context?: StudyContext;
  subject: string;
  predicate: string;
  object: string;
  alternative?: string;
  condition: string;
  exception: string;
}

type ManualActor = 'local-author' | 'example-author';
export interface ManualRevision {
  id: number;
  version: number;
  at: string;
  actor: ManualActor;
  link: ManualLink;
  endpoints: { subject: string; object: string; alternative?: string };
  passage: ManualPassage;
}

export const comparisonKinds = [
  'divergence',
  'contradiction',
  'agreement',
  'incomparable',
] as const;
export type ComparisonKind = (typeof comparisonKinds)[number];
type Pair = [number, number];
interface PairNote {
  ids: Pair;
  versions: Pair;
  kind: ComparisonKind;
  reason: string;
  at: string;
  actor: ManualActor;
}

export interface ManualDraft {
  question: string;
  step:
    | 'question'
    | 'origin'
    | 'passage'
    | 'relation'
    | 'graph'
    | 'compare'
    | 'matches'
    | 'consensus';
  example?: string;
  includeGuidance?: boolean;
  cardDecisions?: CardDecision[];
  fromMatches?: boolean;
  originId?: string;
  parallelTo?: number;
  assessment?: { ids: Pair; kind?: ComparisonKind; reason: string };
  comparisons: PairNote[];
  overview?: boolean;
  passage?: ManualPassage;
  personal?: Extract<ManualPassage, { origin: 'author' }>;
  link: ManualLink;
  selected?: number;
  editing?: number;
  revisions: ManualRevision[];
}

export function startDraft(): ManualDraft {
  return {
    question: '',
    step: 'question',
    link: { subject: '', predicate: '', object: '', condition: '', exception: '' },
    revisions: [],
    comparisons: [],
  };
}

export function usableUrl(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function usablePassage(p?: ManualPassage) {
  if (!p) return false;
  if (p.origin === 'library')
    return !!(
      p.source.excerpt.trim() &&
      (p.source.locator || p.source.page) &&
      p.source.publication &&
      p.source.url &&
      usableUrl(p.source.url)
    );
  return !!(
    p.reference.trim() &&
    p.locator.trim() &&
    p.excerpt.trim() &&
    (!p.url.trim() || usableUrl(p.url))
  );
}

// A revision replaces its own statement only. Never merge by matching concept names.
export function currentLinks(d: ManualDraft) {
  const latest = new Map<number, ManualRevision>();
  d.revisions.forEach((r) => latest.set(r.id, r));
  return [...latest.values()];
}

export type Endpoint = keyof ManualRevision['endpoints'];
export type ManualConcept = { id: string; label: string; introducedBy: number };

// An explicit parallel reading reuses both IDs. A branch still creates fresh targets.
export function manualNetwork(d: ManualDraft) {
  const links = currentLinks(d);
  const concepts = new Map<string, ManualConcept>();
  const outgoing = new Map<string, ManualRevision[]>();
  const targets = new Set<string>();
  for (const r of links) {
    for (const role of ['subject', 'object', 'alternative'] as const) {
      const id = r.endpoints[role];
      if (!id) continue;
      const label = r.link[role]!;
      const existing = concepts.get(id);
      if (existing && existing.label !== label) throw new Error('Conflicting concept identity');
      if (!existing) concepts.set(id, { id, label, introducedBy: r.id });
      if (role !== 'subject') targets.add(id);
    }
    const key = r.endpoints.subject;
    outgoing.set(key, [...(outgoing.get(key) ?? []), r]);
  }
  const roots = [...concepts.values()].filter((c) => !targets.has(c.id));
  return { links, concepts, outgoing, roots };
}

export function fixedEndpoints(d: ManualDraft) {
  const current = currentLinks(d);
  const original = current.find((r) => r.id === d.editing);
  const fixed = new Set<Endpoint>();
  if (d.originId) fixed.add('subject');
  if (d.parallelTo) fixed.add('object');
  if (original)
    for (const role of ['subject', 'object', 'alternative'] as const) {
      const id = original.endpoints[role];
      if (
        id &&
        current.some((r) => r.id !== original.id && Object.values(r.endpoints).includes(id))
      )
        fixed.add(role);
    }
  return fixed;
}

export function extendFrom(d: ManualDraft, originId?: string): ManualDraft {
  const concept = originId ? manualNetwork(d).concepts.get(originId) : undefined;
  if (originId && !concept) throw new Error('Unknown starting concept');
  const next = beginLink(d);
  return { ...next, originId, link: { ...next.link, subject: concept?.label ?? '' } };
}

export function anotherSource(d: ManualDraft, id: number): ManualDraft {
  const base = currentLinks(d).find((r) => r.id === id);
  if (!base || base.endpoints.alternative) throw new Error('Expected a single target');
  const next = extendFrom(d, base.endpoints.subject);
  return { ...next, parallelTo: id, link: { ...next.link, object: base.link.object } };
}

// Equal labels do not establish parallelism. Compare only explicitly shared endpoints.
export function readingsFor(links: ManualRevision[], r: ManualRevision) {
  return links.filter(
    (candidate) =>
      !candidate.endpoints.alternative &&
      !r.endpoints.alternative &&
      candidate.endpoints.subject === r.endpoints.subject &&
      candidate.endpoints.object === r.endpoints.object,
  );
}

export function hasParallel(d: ManualDraft) {
  const links = currentLinks(d);
  const edit = links.find((r) => r.id === d.editing);
  return !!d.parallelTo || (!!edit && readingsFor(links, edit).length > 1);
}

function cleanLink(link: ManualLink): ManualLink {
  return {
    context: cleanContext(link.context),
    subject: link.subject.trim(),
    predicate: link.predicate.trim(),
    object: link.object.trim(),
    ...(link.alternative !== undefined ? { alternative: link.alternative.trim() } : {}),
    condition: link.condition.trim(),
    exception: link.exception.trim(),
  };
}

export function recordIssue(d: ManualDraft) {
  const link = cleanLink(d.link);
  if (
    !d.question.trim() ||
    !usablePassage(d.passage) ||
    !link.subject ||
    !link.predicate ||
    !link.object ||
    link.alternative === ''
  )
    return 'authorRequired';
  if (link.alternative === link.object) return 'networkDistinct';
  if (link.context?.quantity && !/^\d+$/.test(link.context.quantity)) return 'matchInvalidCount';
  const { links, concepts } = manualNetwork(d);
  const previous = links.find((r) => r.id === d.editing);
  if (d.parallelTo !== undefined) {
    const base = links.find((r) => r.id === d.parallelTo);
    if (
      !base ||
      base.endpoints.alternative ||
      d.originId !== base.endpoints.subject ||
      link.object !== base.link.object ||
      d.editing !== undefined
    )
      return 'networkLocked';
  }
  if (link.alternative && hasParallel(d)) return 'networkLocked';
  if (d.originId && (d.editing !== undefined || concepts.get(d.originId)?.label !== link.subject))
    return 'networkLocked';
  if (previous && [...fixedEndpoints(d)].some((role) => previous.link[role] !== link[role]))
    return 'networkLocked';
  const origin = d.originId ?? previous?.endpoints.subject;
  const duplicate = links.find(
    (r) =>
      (!origin || r.endpoints.subject === origin) &&
      JSON.stringify(r.link) === JSON.stringify(link) &&
      JSON.stringify(r.passage) === JSON.stringify(d.passage),
  );
  if (duplicate) return duplicate.id === d.editing ? 'authorNoChange' : 'authorDuplicate';
  return undefined;
}

export function recordLink(
  d: ManualDraft,
  at: string,
  actor: ManualActor = 'local-author',
): ManualDraft {
  if (d.step !== 'relation' || recordIssue(d) || !d.passage)
    throw new Error('Incomplete or duplicate manual statement');
  const current = currentLinks(d);
  const previous = current.find((r) => r.id === d.editing);
  if (d.editing !== undefined && !previous) throw new Error('Unknown manual statement');
  const id = previous?.id ?? current.length + 1;
  const parallel = current.find((r) => r.id === d.parallelTo);
  const version = (previous?.version ?? 0) + 1;
  const link = cleanLink(d.link);
  const endpoint = (role: Endpoint) =>
    previous && previous.link[role] === link[role]
      ? previous.endpoints[role]!
      : 'M' + id + '.' + version + '.' + role;
  const revision: ManualRevision = {
    id,
    version,
    actor,
    at,
    passage: d.passage,
    link,
    endpoints: {
      subject: d.originId ?? endpoint('subject'),
      object: parallel?.endpoints.object ?? endpoint('object'),
      ...(link.alternative ? { alternative: endpoint('alternative') } : {}),
    },
  };
  return {
    ...d,
    step: 'graph',
    editing: undefined,
    selected: revision.id,
    overview: !!(current.length && !previous) || !!link.alternative,
    originId: undefined,
    parallelTo: undefined,
    personal: undefined,
    revisions: [...d.revisions, revision],
  };
}

export function beginLink(d: ManualDraft, previous?: ManualRevision): ManualDraft {
  return {
    ...d,
    step: previous ? 'relation' : 'passage',
    editing: previous?.id,
    originId: undefined,
    parallelTo: undefined,
    passage: previous?.passage,
    personal: undefined,
    link: previous?.link ?? startDraft().link,
  };
}

function samePair(a: Pair, b: Pair) {
  return a[0] === b[0] && a[1] === b[1];
}

export function pairReadings(d: ManualDraft, ids: Pair): [ManualRevision, ManualRevision] {
  const links = currentLinks(d);
  const first = links.find((r) => r.id === ids[0]);
  const second = first && readingsFor(links, first).find((r) => r.id === ids[1]);
  if (!first || !second || first.id >= second.id)
    throw new Error('Expected two distinct parallel statements');
  return [first, second];
}

export function currentComparisons(d: ManualDraft) {
  const latest = new Map<string, PairNote>();
  for (const note of d.comparisons) latest.set(note.ids.join('-'), note);
  return [...latest.values()].map((note) => {
    const [a, b] = pairReadings(d, note.ids);
    return { ...note, stale: !samePair(note.versions, [a.version, b.version]) };
  });
}

export function compareReadings(d: ManualDraft, first: number, second: number): ManualDraft {
  const ids: Pair = first < second ? [first, second] : [second, first];
  pairReadings(d, ids);
  const note = currentComparisons(d).find((n) => samePair(n.ids, ids) && !n.stale);
  return {
    ...d,
    step: 'compare',
    fromMatches: d.step === 'matches' || (d.step === 'compare' && d.fromMatches),
    assessment: { ids, kind: note?.kind, reason: note?.reason ?? '' },
  };
}

export function canAssess(d: ManualDraft) {
  const a = d.assessment;
  return !!(
    d.step === 'compare' &&
    a?.kind &&
    a.reason.trim() &&
    !currentComparisons(d).some(
      (note) =>
        !note.stale &&
        samePair(note.ids, a.ids) &&
        note.kind === a.kind &&
        note.reason === a.reason.trim(),
    )
  );
}

export function recordComparison(
  d: ManualDraft,
  at: string,
  actor: ManualActor = 'local-author',
): ManualDraft {
  if (!canAssess(d) || !d.assessment?.kind)
    throw new Error('Expected a new assessment with a reason');
  const { ids, kind, reason } = d.assessment;
  const [a, b] = pairReadings(d, ids);
  const note: PairNote = {
    ids,
    versions: [a.version, b.version],
    kind,
    reason: reason.trim(),
    at,
    actor,
  };
  return {
    ...d,
    step: d.fromMatches ? 'matches' : 'graph',
    fromMatches: undefined,
    overview: true,
    assessment: undefined,
    comparisons: [...d.comparisons, note],
  };
}

// A pair is eligible only inside an explicitly linked set of readings.
export function comparisonQueue(d: ManualDraft) {
  const links = currentLinks(d);
  const notes = currentComparisons(d);
  const pairs = links.flatMap((a) =>
    readingsFor(links, a)
      .filter((b) => a.id < b.id && (a.link.context || b.link.context))
      .map((b) => {
        const note = notes.find((n) => n.ids[0] === a.id && n.ids[1] === b.id);
        return {
          ...matchContext(a, b),
          state: note ? (note.stale ? 'stale' : 'reviewed') : 'pending',
        } as const;
      }),
  );
  const rank = (m: (typeof pairs)[number]) =>
    m.state === 'reviewed' ? 7 : m.state === 'stale' ? -1 : priority(m);
  return pairs.sort((a, b) => rank(a) - rank(b) || a.ids[0] - b.ids[0] || a.ids[1] - b.ids[1]);
}

export function draftFile(d: ManualDraft) {
  const { concepts, links } = manualNetwork(d);
  return {
    simulation: true,
    artifact: 'manual-draft',
    ...(d.example && { example: d.example }),
    validation: 'unreviewed',
    question: d.question,
    concepts: [...concepts.values()],
    comparisons: currentComparisons(d),
    matching: { rule: matchingRule, pairs: comparisonQueue(d) },
    statements: links.map(({ id, version, link, endpoints, passage, actor, at }) => ({
      id,
      version,
      actor,
      at,
      ...link,
      endpoints,
      operator: link.alternative ? 'any_of' : 'single',
      passage,
    })),
  };
}
