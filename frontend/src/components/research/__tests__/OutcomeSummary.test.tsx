import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { ClaimInference, InferenceRead } from '../../../types/inference';
import { ClaimSummary } from '../ClaimSummary';
import { OutcomeSummary } from '../OutcomeSummary';
import { outcomeIndex } from '../outcomeIndex';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'en' } }),
}));
const member = (role_type: string, entity_slug: string) => ({
  role_type,
  entity_slug,
  entity_id: entity_slug,
});
const participants = [member('agent', 'x'), member('condition', 'c'), member('target', 'y')];
const claim: ClaimInference = {
  score: null,
  coverage: 0,
  confidence: 0,
  disagreement: 0,
  claim_id: 'g',
  kind: 'treats',
  participants,
  comparators: [],
  comparator_category: 'placebo',
  source_count: 2,
  finding_count: 2,
  context_count: 0,
  relation_ids: ['a', 'b'],
  supporting_count: 1,
  neutral_count: 1,
  contradicting_count: 0,
  reviews_disagreeing: 1,
};
const records = ['a', 'b', 'c'].map((id, i) => ({
  id,
  source_id: i === 1 ? 'second' : 'first',
  roles: [{ relation_revision_id: id }],
  passage: {
    block: id,
    url: 'https://example.org/#' + id,
    relation_revision_id: id,
    assessment: 'located',
    note: { en: 'note ' + id, fr: id },
    excerpt: 'original ' + id,
    locator: id,
  },
}));
const reading = { relations_by_kind: { treats: records } } as unknown as InferenceRead;
const index = (claims: ClaimInference[], data = reading) => outcomeIndex(data, claims, 'x', 'c');
function Location() {
  return <output>{useLocation().search}</output>;
}
describe('Research outcome navigation', () => {
  it('counts shared documents once but keeps estimates and relation kinds separate', () => {
    const next = {
      ...claim,
      claim_id: 'h',
      relation_ids: ['c'],
      finding_count: 1,
      source_count: 1,
      comparator_category: 'unspecified' as const,
    };
    const rows = index([claim, next, { ...next, kind: 'causes', claim_id: 'i' }]);
    expect(rows).toHaveLength(2);
    expect(rows[0].groups.map((g) => g.claim.claim_id)).toEqual(['g', 'h']);
    expect(rows[0].sources.size).toBe(2);
    expect(rows[0].disputed).toBe(true);
    expect(outcomeIndex(reading, [claim], 'c', 'x')[0].key).toBe(rows[0].key);
  });
  it('keeps combination therapies, other roles and context-only entries out of direct findings', () => {
    expect(
      index([
        { ...claim, participants: [...participants, member('agent', 'alt')] },
        {
          ...claim,
          participants: [member('agent', 'alt'), ...participants.slice(1)],
          comparators: [member('control_group', 'x')],
        },
        { ...claim, finding_count: 0, context_count: 2 },
      ]),
    ).toEqual([]);
  });
  it('rejects incomplete and duplicate joins and never uses a stale passage', () => {
    expect(
      index([
        { ...claim, relation_ids: ['a', 'a'] },
        { ...claim, source_count: 1 },
        { ...claim, relation_ids: ['a', 'missing'] },
      ]),
    ).toEqual([]);
    const duplicate = {
      ...reading,
      relations_by_kind: {
        ...reading.relations_by_kind,
        other: [reading.relations_by_kind.treats[0]],
      },
    };
    expect(index([claim], duplicate)).toEqual([]);
    const stale = {
      ...records[0],
      passage: { ...records[0].passage, assessment: 'conflict', relation_revision_id: 'other' },
    };
    const rows = index([claim], {
      relations_by_kind: { treats: [stale, records[1]] },
    } as unknown as InferenceRead);
    expect(rows[0].groups[0].located.map((r) => r.id)).toEqual(['b']);
    expect(rows[0].conflict).toBe(true);
  });
  it('links the two exact passages to the existing comparison and preserves the question', () => {
    const rows = index([claim]);
    render(
      <MemoryRouter initialEntries={['/?topic=x&context=c&outcome=' + rows[0].key]}>
        <OutcomeSummary rows={rows} total={1} change={vi.fn()} />
        <Location />
      </MemoryRouter>,
    );
    expect(screen.getByText('note a')).toBeTruthy();
    fireEvent.click(screen.getByText('outcomes.compare'));
    const q = new URLSearchParams(screen.getByRole('status').textContent!);
    expect(Object.fromEntries(q)).toEqual({
      topic: 'x',
      context: 'c',
      claim: 'g',
      relation: 'a',
      against: 'b',
      layer: 'compare',
      outcome: rows[0].key,
    });
  });
  it('does not present a disputed extraction as support on the list', () => {
    render(<ClaimSummary claim={claim} flagged />);
    expect(screen.getByText('outcomes.conflict')).toBeTruthy();
    expect(screen.queryByText('outcomes.supports')).toBeNull();
  });
});
