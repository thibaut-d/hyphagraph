import { evidenceFor, type Question, type Selection } from './model';

export function measurement(q: Question, id: string) {
  const item = evidenceFor(q, id);
  const observation = item.observation;
  const measure = q.series?.measures.find((m) => m.key === observation?.metric);
  if (!observation || !measure || q.conditions.length !== 2)
    throw new Error('Unbound paired measurement ' + id);
  return { item, observation, measure };
}

export function sameMeasure(q: Question, id: string) {
  const { measure } = measurement(q, id);
  return q.assertions.filter((a) => a.observation?.metric === measure.key);
}

export function focusMeasure(q: Question, selection: Selection, key: string) {
  const matches = q.assertions.filter((a) => a.observation?.metric === key);
  const target = matches.find((a) => a.id === selection.focus) ?? matches[0];
  if (!target) throw new Error('No observation for ' + key);
  return { focus: target.id, node: target.observation!.protocol };
}

export function costPerMillion(rate: number, throughput: number) {
  if (!Number.isFinite(rate) || rate < 0 || !Number.isFinite(throughput) || throughput <= 0)
    throw new Error('Invalid cost scenario');
  return rate * (1000000 / (3600 * throughput));
}
