import type { ManualRevision } from './manual';

export const resultKinds = ['effect', 'relevance', 'count'] as const;
export const resultDirections = ['lower', 'higher', 'uncertain'] as const;
export type StudyContext = {
  population?: string;
  comparator?: string;
  time?: string;
  unit?: string;
  kind?: (typeof resultKinds)[number];
  direction?: (typeof resultDirections)[number];
  quantity?: string;
};

export function cleanContext(c?: StudyContext): StudyContext | undefined {
  if (!c) return undefined;
  const context: StudyContext = {
    population: c.population?.trim() || undefined,
    comparator: c.comparator?.trim() || undefined,
    time: c.time?.trim() || undefined,
    unit: c.unit?.trim() || undefined,
    kind: c.kind,
    direction: c.kind === 'effect' ? c.direction : undefined,
    quantity:
      c.kind === 'count' ? c.quantity?.trim().replace(/^0+(?=\d)/, '') || undefined : undefined,
  };
  return Object.values(context).some(Boolean) ? context : undefined;
}

export const dimensions = [
  'population',
  'comparator',
  'kind',
  'time',
  'unit',
  'direction',
  'quantity',
] as const;
export type Dimension = (typeof dimensions)[number];
function key(field: Dimension, s: string) {
  const value = s.normalize('NFC').trim().replace(/\s+/gu, ' ');
  // Preserve case in units. No synonyms, date arithmetic or scale conversion.
  return field === 'unit' ? value : value.toLowerCase();
}

export const matchingRule = 'manual-context-01';
export function matchContext(a: ManualRevision, b: ManualRevision) {
  const x = a.link.context ?? {};
  const y = b.link.context ?? {};
  const fields = dimensions.filter((field) => {
    if (field === 'quantity') return x.kind === 'count' && y.kind === 'count';
    if (field === 'direction') return x.kind === 'effect' && y.kind === 'effect';
    return true;
  });
  const differences: Dimension[] = [];
  const missing: Dimension[] = [];
  for (const field of fields) {
    const l = x[field],
      r = y[field];
    if (!l || !r) missing.push(field);
    else if (key(field, l) !== key(field, r)) differences.push(field);
  }
  const different = (f: Dimension) => differences.includes(f);
  const scopeDifference = different('population') || different('comparator') || different('kind');
  const contrast = different('quantity')
    ? 'numbers'
    : different('direction')
      ? x.direction === 'uncertain' || y.direction === 'uncertain'
        ? 'uncertainty'
        : 'opposite'
      : undefined;
  const status = scopeDifference
    ? 'separate'
    : missing.length
      ? 'incomplete'
      : different('time') || different('unit')
        ? 'check'
        : 'aligned';
  const sameDocument =
    a.passage.origin === 'library' &&
    b.passage.origin === 'library' &&
    a.passage.source.id === b.passage.source.id;
  return {
    ids: [a.id, b.id] as const,
    versions: [a.version, b.version] as const,
    fields,
    differences,
    missing,
    contrast,
    status,
    sameDocument,
  } as const;
}
export type ContextMatch = ReturnType<typeof matchContext>;

export function priority(m: ContextMatch) {
  if (m.status === 'separate') return 5;
  if (m.status === 'incomplete') return 4;
  return (m.contrast ? 0 : 2) + (m.status === 'check' ? 1 : 0);
}
