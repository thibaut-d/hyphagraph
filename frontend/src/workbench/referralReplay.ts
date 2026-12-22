import type { Assertion, Branch, Question, Term } from './model';
import recorded from './referralReplay.json';

// Offline display pack for the exact simulated topology checked by the Python suite.
// Translation keys and historical tile IDs never decide membership or admission.
const labels: Record<string, Term> = {
  'h:adequate_level_1_care': { role: 'context', name: 'adequate' },
  'h:refractory_pain': { role: 'condition', name: 'resistant' },
  'h:local_pain_service': { role: 'optionA', name: 'local' },
  'h:hospital_specialty_service': { role: 'optionB', name: 'hospital' },
  'h:liaison_letter': { role: 'document', name: 'letter' },
  'h:request_form_annex_3': { role: 'document', name: 'form' },
};

type Replay = typeof recorded;
type Display = Pick<
  Question,
  | 'conditions'
  | 'operator'
  | 'predicate'
  | 'junction'
  | 'branches'
  | 'assertions'
  | 'agreement'
  | 'membership'
  | 'rootId'
>;

export function referralReplay(
  rows: Assertion[],
  explanations: Record<string, NonNullable<Branch['explanation']>>,
  graph: Replay = recorded,
): Display {
  const fail = (): never => {
    throw new Error('Unsupported referral projection');
  };
  if (
    graph.actor !== 'h:physician' ||
    graph.modality !== 'may' ||
    graph.polarity !== 'positive' ||
    graph.choice !== 'any_of' ||
    graph.guard !== 'all_of' ||
    graph.context !== 'h:pain_type' ||
    graph.exceptions !== 'unknown' ||
    graph.grade !== 'unverified'
  )
    fail();
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const node = (id: string) => byId.get(id) ?? fail();
  const term = (id: string) => labels[node(id).concept] ?? fail();
  const group = (id: string) => graph.groups.find((g) => g.revision === id) ?? fail();
  const row = (id: string) => rows.find((r) => 'sim:' + r.id === group(id).assertion) ?? fail();
  const rootId = row(graph.root).id;
  if (
    node(graph.root).concept !== 'h:refer_to_level_2' ||
    row(graph.root).kind !== 'recommendation' ||
    byId.size !== 7 ||
    graph.nodes.length !== 7 ||
    graph.groups.length !== 3 ||
    graph.links.length !== 6
  )
    fail();
  const conditions = graph.links
    .filter((l) => l.predicate === 'requires' && l.end === graph.root)
    .map((l) => term(l.start))
    .sort((a, b) => a.name.localeCompare(b.name));
  const branches = graph.links
    .filter((l) => l.predicate === 'option' && l.start === graph.root)
    .map((l) => {
      const option = term(l.end);
      const matches = graph.links.filter((e) => e.predicate === 'attachment' && e.start === l.end);
      const attachment = matches[0] ?? fail();
      const detail = row(attachment.revision);
      if (
        matches.length !== 1 ||
        detail.kind !== 'step' ||
        attachment.end !== attachment.revision ||
        node(attachment.end).revision !== attachment.revision
      )
        fail();
      return {
        id: rootId,
        term: option,
        explanation: explanations[option.name] ?? fail(),
        detail: { id: detail.id, term: term(attachment.end) },
      };
    });
  const expected = [...conditions, ...branches.map((b) => b.term)];
  if (
    expected.map((t) => t.name).join() !== 'adequate,resistant,local,hospital' ||
    branches.map((b) => b.detail.id + '-' + b.detail.term.name).join() !== 'R19-form,R18-letter'
  )
    fail();
  const membership: Record<string, Term[]> = {};
  for (const g of graph.groups) {
    const id = row(g.revision).id;
    const branch = branches.find((b) => b.detail.id === id);
    const members = branch ? [branch.term, branch.detail.term] : expected;
    const actual = g.participants.map(term);
    if (
      actual.length !== members.length ||
      !members.every((m) => actual.includes(m)) ||
      graph.links.some(
        (l) =>
          l.revision === g.revision &&
          ![l.start, l.end].every((key) => key === graph.root || g.participants.includes(key)),
      )
    )
      fail();
    if (g.anchors.join() !== (id === rootId ? 'sim:excerpt:0,sim:excerpt:1' : 'sim:excerpt:1'))
      fail();
    membership[id] = members;
  }
  return {
    rootId,
    conditions,
    branches,
    membership,
    operator: 'and',
    junction: 'or',
    predicate: 'permission',
    agreement: 'single',
    assertions: [row(graph.root), ...rows.filter((r) => r.id !== rootId)],
  };
}
