import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../i18n';
import type { InferenceRead } from '../../../types/inference';
import { TopicGraph } from '../TopicGraph';

vi.unmock('react-i18next');

async function open(query = '') {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  await i18n.changeLanguage('fr');
  const member = (id: string, role_type: string) => ({ entity_id: id, entity_slug: id, role_type });
  const claims = ['Douleur', 'Sommeil'].map((name, i) => ({
    claim_id: 'c' + i,
    relation_ids: ['r' + i],
    kind: 'effect',
    participants: [
      member('Sujet', 'agent'),
      member('Affection', 'condition'),
      member(name, 'target'),
    ],
    comparators: [],
    finding_count: 1,
    source_count: 1,
    context_count: 0,
  }));
  const reading = {
    entity_id: 'Sujet',
    claim_inferences: claims,
    relations_by_kind: {
      effect: claims.map((c, i) => ({
        id: 'r' + i,
        source_id: 's' + i,
        roles: c.participants,
      })),
    },
  } as unknown as InferenceRead;
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={['/?topic=Sujet&context=Affection' + query]}>
        <TopicGraph
          reading={reading}
          matches={reading.claim_inferences!}
          title="Sujet × Affection"
          context="Affection"
          flagged={new Set()}
          showAll={vi.fn()}
          divergent={0}
          setContext={vi.fn()}
          toggleDivergent={vi.fn()}
        />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Research topic graph controls', () => {
  it('updates both the evidence link and the two-result path when the active node changes', async () => {
    await open();
    const node = screen.getByRole('button', { name: /Sommeil/ });
    expect(node).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(node);
    expect(node).toHaveAttribute('aria-pressed', 'true');
    const group = screen.getByRole('group', { name: /Sommeil/ }).querySelector('a')!;
    const path = screen.getByRole('link', { name: /Explorer une piste via Affection/ });
    const params = (link: HTMLElement) =>
      new URL(link.getAttribute('href')!, 'https://example.test').searchParams;
    expect(Object.fromEntries(params(group))).toEqual({
      topic: 'Sujet',
      context: 'Affection',
      node: 'target:Sommeil',
      claim: 'c1',
      relation: 'r1',
    });
    expect(Object.fromEntries(params(path))).toEqual({
      ...Object.fromEntries(params(group)),
      via: 'Affection',
      branch: 'r0',
    });
    expect(screen.getByText(/« Sommeil » et « Douleur »/)).toBeInTheDocument();
  });
  it('warns when a shared node has disappeared and waits for explicit recentering', async () => {
    await open('&node=target:gone');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Recentrer' }));
    expect(screen.getByRole('button', { name: /Douleur/ })).toHaveAttribute('aria-pressed', 'true');
  });
});
