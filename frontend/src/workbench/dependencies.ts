// A passage belongs to one document. Several passages can support the same
// finding. A card requires every finding it cites, including through other cards.
export interface Finding {
  id: string;
  citations: { document: string; passage: string }[];
}
export interface CardDependency {
  id: string;
  inputs: string[];
}
export interface DependencyGraph {
  findings: Finding[];
  cards: CardDependency[];
}

export function projectDependencies(graph: DependencyGraph, withdrawn?: string) {
  const { findings, cards } = graph;
  const ids = [...findings, ...cards].map(({ id }) => id);
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate dependency identifier');
  const results = findings.map(({ id, citations }) => {
    const documents = [...new Set(citations.map((c) => c.document))];
    const retained = documents.filter((doc) => doc !== withdrawn);
    return { id, citations, documents, retained, affected: retained.length !== documents.length };
  });
  if (withdrawn && !results.some((f) => f.affected)) throw new Error('Unlinked document');

  // Preserve all routes for inspection, but count a shared descendant once.
  function routes(
    id: string,
    via: string[],
  ): { finding: (typeof results)[number]; via: string[] }[] {
    if (via.includes(id)) throw new Error('Cyclic card dependency');
    const finding = results.find((item) => item.id === id);
    if (finding) return [{ finding, via }];
    const card = cards.find((item) => item.id === id);
    if (!card?.inputs.length) throw new Error('Missing dependency for ' + id);
    return card.inputs.flatMap((input) => routes(input, [id, ...via]));
  }
  const projections = cards.map((card) => {
    const paths = routes(card.id, []);
    const affected = paths.filter((path) => path.finding.affected);
    const complete = paths.every((path) => path.finding.retained.length > 0);
    const indirect = affected.length > 0 && affected.every((path) => path.via.length > 1);
    return { ...card, paths, affected, complete, indirect };
  });
  return {
    findings: results,
    cards: projections,
    affected: projections.filter((c) => c.affected.length),
  };
}

export type DependencyProjection = ReturnType<typeof projectDependencies>;
export type AffectedCard = DependencyProjection['cards'][number];
export type Decision = 'warning' | 'suspended';
export type Choices = Partial<Record<string, Decision>>;
export type EvidenceLink = { document: string; passage: string; finding: string };
export type RecoveryEvent = {
  card: string;
  action: 'approve' | 'publish';
  at: string;
  actor: 'local-reviewer';
};
export type Snapshot = 'original' | 'withdrawal' | 'current';
export interface RetractionCase {
  notice: { document: string; at: string; reason: string };
  choices: Choices;
  signature?: { actor: 'local-reviewer'; at: string };
  recovery?: {
    link: EvidenceLink;
    linkedAt: string;
    actor: 'local-reviewer';
    events: RecoveryEvent[];
    read: string[];
  };
}

export function canSign(graph: DependencyProjection, choices: Choices) {
  return (
    graph.affected.length > 0 &&
    Object.keys(choices).length === graph.affected.length &&
    graph.affected.every(
      ({ id, complete }) => choices[id] === 'suspended' || (complete && choices[id] === 'warning'),
    )
  );
}

export function signDecisions(
  graph: DependencyGraph,
  state: RetractionCase,
  at: string,
): RetractionCase {
  const projection = projectDependencies(graph, state.notice.document);
  if (state.signature || !canSign(projection, state.choices))
    throw new Error('Invalid retraction decisions');
  return { ...state, choices: { ...state.choices }, signature: { actor: 'local-reviewer', at } };
}

export function readerStatus(card: AffectedCard, state?: RetractionCase) {
  if (!card.affected.length) return 'available';
  if (!state?.signature) return 'pending';
  const decision = state.choices[card.id];
  if (!decision || (!card.complete && decision !== 'suspended'))
    throw new Error('Missing or unsafe decision');
  if (card.complete && publishedRevision(state, card.id)) return 'revised';
  return decision;
}

// Attach one specific passage to the selected finding. Other results in the
// publication, and the original graph and decisions, remain untouched.
export function caseProjection(
  graph: DependencyGraph,
  state?: RetractionCase,
  snapshot: Snapshot = 'current',
) {
  if (snapshot === 'original') return projectDependencies(graph);
  const link = state?.recovery?.link;
  if (!link || snapshot === 'withdrawal') return projectDependencies(graph, state?.notice.document);
  const findings = graph.findings.map((item) =>
    item.id !== link.finding
      ? item
      : {
          ...item,
          citations: [...item.citations, { document: link.document, passage: link.passage }],
        },
  );
  return projectDependencies({ ...graph, findings }, state?.notice.document);
}

export function linkFinding(
  graph: DependencyGraph,
  state: RetractionCase,
  link: EvidenceLink,
  at: string,
): RetractionCase {
  const target = caseProjection(graph, state).findings.find((f) => f.id === link.finding);
  if (
    !state.signature ||
    state.recovery ||
    !target?.affected ||
    target.retained.length ||
    !link.passage.trim() ||
    !link.document.trim() ||
    link.document === state.notice.document ||
    graph.findings.some((f) => f.citations.some((c) => c.passage === link.passage))
  ) {
    throw new Error('Invalid replacement passage');
  }
  const { finding, document, passage } = link;
  return {
    ...state,
    recovery: {
      link: { finding, document, passage },
      actor: 'local-reviewer',
      linkedAt: at,
      events: [],
      read: [],
    },
  };
}

export function publishedRevision(state: RetractionCase, card: string) {
  return state.recovery?.events.find((e) => e.action === 'publish' && e.card === card);
}

// A scientific dependency can be complete while its public edition is still
// suspended. Check every required upstream card before each transition.
export function recoveryQueue(graph: DependencyGraph, state: RetractionCase) {
  const { recovery } = state;
  if (!recovery) return [];
  const projection = caseProjection(graph, state);
  return projection.cards
    .filter(
      (c) =>
        state.choices[c.id] === 'suspended' &&
        c.paths.some((p) => p.finding.id === recovery.link.finding),
    )
    .map((card) => {
      const approved = recovery.events.find((e) => e.card === card.id && e.action === 'approve');
      const published = publishedRevision(state, card.id);
      const blocked = card.paths
        .flatMap((path) => path.via)
        .find(
          (id) =>
            id !== card.id && state.choices[id] === 'suspended' && !publishedRevision(state, id),
        );
      const step = published
        ? 'published'
        : blocked || !card.complete
          ? 'blocked'
          : approved
            ? 'publish'
            : 'approve';
      return { id: card.id, step, blocked, approved, published } as const;
    });
}

export function recordRecovery(
  graph: DependencyGraph,
  state: RetractionCase,
  card: string,
  action: RecoveryEvent['action'],
  at: string,
): RetractionCase {
  const item = recoveryQueue(graph, state).find((c) => c.id === card);
  if (!state.signature || !state.recovery || item?.step !== action)
    throw new Error('Invalid recovery transition');
  const event: RecoveryEvent = { card, action, at, actor: 'local-reviewer' };
  return { ...state, recovery: { ...state.recovery, events: [...state.recovery.events, event] } };
}

export function unreadRevisions(state?: RetractionCase) {
  const recovery = state?.recovery;
  return recovery
    ? recovery.events
        .filter((e) => e.action === 'publish' && !recovery.read.includes(e.card))
        .map((e) => e.card)
    : [];
}

export function readRevision(state: RetractionCase, card: string): RetractionCase {
  if (!state.recovery || !unreadRevisions(state).includes(card)) return state;
  return { ...state, recovery: { ...state.recovery, read: [...state.recovery.read, card] } };
}
