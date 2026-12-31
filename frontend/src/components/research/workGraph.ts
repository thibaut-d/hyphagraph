import type { ClaimInference, InferenceRead } from '../../types/inference';
import type { Question } from '../../api/researchQuestions';
import type { Finding } from './comparison';
import { findings } from './comparison';
import { getExplanation } from '../../api/explanations';
import { bindEvidence } from './researchSelection';

import type { FindingRef as Pin, GraphFieldEdit } from '../../api/researchGraphs';
export type { FindingRef as Pin } from '../../api/researchGraphs';

// Keep identifiers only. No cached text, scores or bibliographic data.
export function reference(claim: string, row: Finding): Pin | undefined {
  const { relation, source } = row;
  const revision = relation.roles[0]?.relation_revision_id;
  if (
    !revision ||
    !claim ||
    source.statement_kind !== 'finding' ||
    !relation.roles.every((role) => role.relation_revision_id === revision) ||
    source.source_id !== relation.source_id ||
    source.relation_id !== relation.id
  )
    return;
  return { claim, relation: relation.id, source: source.source_id, revision };
}

export function parsePins(raw: string | null): Pin[] {
  if (raw === null) return [];
  const pins: unknown = JSON.parse(raw);
  if (
    !Array.isArray(pins) ||
    pins.some(
      (item) =>
        !item ||
        !['claim', 'relation', 'source', 'revision'].every(
          (key) => typeof item[key] === 'string' && item[key],
        ),
    ) ||
    new Set(pins.map((item) => item.relation)).size !== pins.length
  )
    throw new Error('Invalid saved relations');
  return pins;
}

export interface SelectionGroup {
  claim: ClaimInference;
  rows: Finding[];
  omitted: Finding[];
}

export function selectGroup(claim: ClaimInference, rows: Finding[], pins: Pin[]): SelectionGroup {
  const selected: Finding[] = [];
  for (const pin of pins) {
    if (pin.claim !== claim.claim_id) continue;
    const row = rows.find((item) => item.relation.id === pin.relation);
    if (!row) continue;
    const ref = reference(claim.claim_id, row);
    if (ref && ref.source === pin.source && ref.revision === pin.revision) selected.push(row);
  }
  return {
    claim,
    rows: selected,
    omitted: findings(rows).filter((row) => !selected.includes(row)),
  };
}

// The original claim boundary is kept even for apparently identical outcome labels.
// Fetch once per claim, with bounded parallelism for larger selections.
export async function resolveSelection(
  reading: InferenceRead,
  pins: Pin[],
  edits: GraphFieldEdit[] = [],
) {
  const groups: SelectionGroup[] = [];
  const ids = Array.from(new Set(pins.map((pin) => pin.claim)));
  const claims = reading.claim_inferences ?? [];
  for (let i = 0; i < ids.length; i += 3) {
    const batch = await Promise.all(
      ids.slice(i, i + 3).map(async (id) => {
        const matches = claims.filter((c) => c.claim_id === id);
        if (matches.length !== 1) return;
        const claim = matches[0];
        const explanation = await getExplanation(reading.entity_id, id);
        const rows = bindEvidence(reading, claim, explanation);
        if (rows) return selectGroup(claim, rows, pins);
      }),
    );
    for (const group of batch) if (group?.rows.length) groups.push(group);
  }
  for (const group of groups) {
    group.rows = group.rows.map((row) => {
      const edit = edits.find((e) => e.evidence.pin.relation === row.relation.id);
      if (!edit) return row;
      const pin = reference(group.claim.claim_id, row);
      if (
        !pin ||
        edit.evidence.pin.revision !== pin.revision ||
        edit.evidence.pin.claim !== pin.claim ||
        edit.evidence.pin.source !== pin.source
      )
        throw new Error('Invalid graph field revision');
      return { ...row, fieldEdit: edit };
    });
  }
  const rows = groups.flatMap((group) => group.rows);
  const included = new Set(rows.map((row) => row.relation.id));
  return {
    groups,
    rows,
    sourceCount: new Set(rows.map((row) => row.source.source_id)).size,
    stale: pins.filter((pin) => !included.has(pin.relation)),
  };
}

// Use the same group order as the numbered text export, even for interleaved pins.
export function citationPins(groups: SelectionGroup[]) {
  return groups.flatMap(({ claim, rows }) => rows.map((row) => reference(claim.claim_id, row)!));
}

export function questionCitations(q: Question, citations: Pin[]) {
  if (q.changed) return;
  const numbers = q.evidence.map(
    ({ pin }) =>
      citations.findIndex(
        (c) =>
          c.relation === pin.relation &&
          c.claim === pin.claim &&
          c.revision === pin.revision &&
          c.source === pin.source,
      ) + 1,
  );
  if (numbers.every(Boolean)) return numbers;
}

// Surface an unrepresented polarity without equating neutrality with opposition.
export function firstUnseenDirection(rows: Finding[], omitted: Finding[]) {
  const seen = new Set(rows.map((row) => row.relation.direction));
  for (const direction of ['contradicts', 'supports', 'neutral']) {
    if (seen.has(direction)) continue;
    const candidate = omitted.find((row) => row.relation.direction === direction);
    if (candidate) return candidate;
  }
}

export function directionSummary(rows: Finding[]) {
  // A flagged extraction cannot establish agreement or opposition between papers.
  const directions = new Set(
    rows
      .filter((row) => row.relation.passage?.assessment !== 'conflict')
      .map((row) => row.relation.direction),
  );
  if (directions.has('supports') && directions.has('contradicts')) return 'workGraph.opposed';
  if (directions.has('neutral') && (directions.has('supports') || directions.has('contradicts')))
    return 'workGraph.mixed';
  return undefined;
}
