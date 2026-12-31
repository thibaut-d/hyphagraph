import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { reuse, type Workspace } from '../../../api/reuse';
import { ReusePanel } from '../ReusePanel';
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'fr' } }),
}));
vi.mock('../../../api/reuse', () => ({ reuse: { workspace: vi.fn(), preview: vi.fn() } }));
function setup(received: boolean) {
  const item = {
    evidence: {
      relation: 'a',
      category: 'finding',
      document: { title: 'Study A', url: 'https://example.org/a' },
      roles: [],
      extractions: [],
      excerpt: 'Reviewed passage',
    },
    events: [],
  };
  const data = {
    version: 2,
    received,
    missing: 1,
    items: [
      item,
      {
        ...item,
        evidence: {
          ...item.evidence,
          relation: 'b',
          document: { title: 'Study B', url: 'https://example.org/b' },
        },
        events: [{ id: 'one', action: 'accept', at: '2026-01-01' }],
      },
    ],
  };
  vi.mocked(reuse.workspace).mockResolvedValue(data as unknown as Workspace);
  render(
    <MemoryRouter>
      <ReusePanel id="id" back="/" />
    </MemoryRouter>,
  );
}
describe('Reviewed reuse', () => {
  it('starts with an empty source selection, clears it on mode change and exports only explicit agreements', async () => {
    setup(false);
    const choices = await screen.findAllByRole('checkbox');
    expect(choices).toHaveLength(2);
    expect(screen.getByText('reuse.preview')).toBeDisabled();
    fireEvent.click(choices[0]);
    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: 'reuse.statements' }));
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.getByText('reuse.preview')).toBeDisabled();
    vi.mocked(reuse.preview).mockResolvedValue({
      mode: 'statements',
      nodes: [],
      relationships: [],
      fingerprint: 'signed-selection',
      excluded: 2,
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByText('reuse.preview'));
    expect(within(await screen.findByRole('dialog')).getByText('reuse.download')).toBeTruthy();
    expect(reuse.preview).toHaveBeenCalledWith('id', { mode: 'statements', relations: ['b'] });
  });
  it('does not expose transfer or proposal controls in the reviewer queue', async () => {
    setup(true);
    await screen.findByText('Study A');
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByText('reuse.preview')).toBeNull();
    expect(screen.queryByText('reuse.propose')).toBeNull();
    expect(screen.getByText('reuse.inspect')).toBeTruthy();
  });
});
