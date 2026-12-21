import { sameTopic, versionState, type VersionBook } from './cardVersions';
import { evidenceFor } from './model';

export type Card = 'pain' | 'fatigue';
export type Step = 'options' | 'explain';
export type Target = Card | Step;
export type TriageTarget = Exclude<Target, 'pain'>;
export type Disposition = 'revise' | 'retain' | 'defer';
export type ImpactDecision = {
  target: TriageTarget;
  action: Disposition | 'reopen';
  reason: string;
  at: string;
  inputs: Partial<Record<Card, string>>;
};
export type Triage = { action?: Disposition | 'reopen'; reason: string };
export type ImpactView = {
  focus: 'graph' | 'protected' | Target;
  layout: 'graph' | 'list';
  entry?: Triage;
};

export const startImpact: ImpactView = { focus: 'graph', layout: 'graph' };

// A step explicitly reuses one or more card passages. Topic proximity alone is not a link.
const reuse: Record<Step, Card[]> = { options: ['pain'], explain: ['pain', 'fatigue'] };
export const cards: Card[] = ['pain', 'fatigue'];
export const steps: Step[] = ['options', 'explain'];

export function impactGraph(book: VersionBook) {
  const { revision } = book;
  if (!revision) throw new Error('An incoming publication is required');
  const { paper } = revision;
  const previousFatigue = evidenceFor(book.study.q, 'AC4');
  const outcomes: Record<Card, { passageId: string; outcome: string }> = {
    pain: { passageId: paper.source.passageId!, outcome: paper.outcome },
    fatigue: paper.fatigue,
  };
  const expected = { pain: book.topic.outcome, fatigue: previousFatigue.estimate!.outcome };
  const direct = cards.filter((id) =>
    sameTopic(
      { ...book.topic, outcome: expected[id] },
      { ...paper, outcome: outcomes[id].outcome },
    ),
  );
  const indirect = steps.filter((step) => reuse[step].some((input) => direct.includes(input)));
  const targets: Target[] = [...direct, ...indirect];
  // Retain every supporting route while rendering a destination only once.
  const routes = (target: Target) => {
    const inputs: Card[] = target === 'pain' || target === 'fatigue' ? [target] : reuse[target];
    return inputs
      .filter((id) => direct.includes(id))
      .map((id) => ({ via: id, passage: outcomes[id].passageId }));
  };
  const history = (target: Target) => book.impactDecisions.filter((d) => d.target === target);
  const dependencyStamp = (target: Target): ImpactDecision['inputs'] =>
    Object.fromEntries(
      routes(target).map(({ via, passage }) => {
        const sequence =
          via === target ? 0 : via === 'pain' ? book.events.length : history(via).length;
        return [
          via,
          JSON.stringify([book.snapshot, book.lang, paper.source.id, passage, sequence]),
        ];
      }),
    );
  const state = (target: Target) => {
    const log = history(target);
    const last = log[log.length - 1];
    const inputs = dependencyStamp(target);
    const changed = last ? cards.filter((id) => last.inputs[id] !== inputs[id]) : [];
    const current = changed.length ? undefined : last;
    const status =
      target === 'pain'
        ? versionState(book).status
        : (current?.action ?? (last ? 'stale' : 'receive'));
    return { log, current, status, changed } as const;
  };
  const pending = targets.filter(
    (t) => !['approve', 'activate', 'retain', 'revise'].includes(state(t).status),
  );
  const next = pending.find((id) => state(id).status === 'stale') ?? pending[0];
  return {
    direct,
    indirect,
    targets,
    routes,
    previousFatigue,
    state,
    pending,
    next,
    dependencyStamp,
  };
}

export function recordImpact(
  book: VersionBook,
  target: Target,
  entry: Triage,
  at: string,
): VersionBook {
  const graph = impactGraph(book);
  const existing = graph.state(target).current;
  const closed = existing && existing.action !== 'reopen';
  if (
    !graph.targets.includes(target) ||
    target === 'pain' ||
    !entry.action ||
    !entry.reason.trim() ||
    (entry.action === 'reopen') !== !!closed
  )
    throw new Error('Unavailable or incomplete impact decision');
  const event: ImpactDecision = {
    target,
    action: entry.action,
    reason: entry.reason.trim(),
    at,
    inputs: graph.dependencyStamp(target),
  };
  return { ...book, impactDecisions: [...book.impactDecisions, event] };
}
