import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { researchGraphs } from '../../../api/researchGraphs';
import { ErrorCode } from '../../../utils/errorHandler';
import { WorkingSelection } from '../WorkingSelection';
import { SavedGraphs } from '../SavedGraphs';

const auth = vi.hoisted(() => ({ user: { id: 'alice' } as { id: string } | null }));
vi.mock('../../../auth/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../../../api/researchGraphs', () => ({
  researchGraphs: {
    library: vi.fn(),
    history: vi.fn(),
    read: vi.fn(),
    append: vi.fn(),
    create: vi.fn(),
  },
}));
vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({
    t: (key: string, values?: { number?: number }) => key + (values?.number ?? ''),
    i18n: { language: 'fr' },
  }),
}));

const guest = 'hyphagraph:research:topic';
const pins = [{ claim: 'group', source: 'paper', relation: 'finding', revision: 'original' }];
const first = {
  entity_id: 'topic',
  graph_id: 'g',
  name: 'Private project',
  number: 1,
  based_on: null,
  created_at: '2026-01-01T10:00:00Z',
  count: 1,
};
const latest = { ...first, number: 2, based_on: 1 };
const opened = vi.fn();
function Reader() {
  return (
    <MemoryRouter>
      <WorkingSelection entity="topic">
        <SavedGraphs entity="topic" onOpen={opened} />
      </WorkingSelection>
    </MemoryRouter>
  );
}
function clickDialog(action: string) {
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'savedGraphs.' + action }),
  );
}

describe('private working selections', () => {
  beforeEach(() => {
    sessionStorage.clear();
    auth.user = { id: 'alice' };
    vi.clearAllMocks();
  });

  it('keeps guest pins through sign-in and isolates saved names across accounts', async () => {
    sessionStorage.setItem(guest, JSON.stringify(pins));
    auth.user = null;
    const view = render(<Reader />);
    expect(screen.getByRole('link', { name: 'savedGraphs.signIn' })).toHaveAttribute(
      'href',
      '/account',
    );
    auth.user = { id: 'alice' };
    view.rerender(<Reader />);
    vi.mocked(researchGraphs.create).mockResolvedValue({ ...first, pins });
    fireEvent.click(screen.getByText('savedGraphs.save'));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: ' Private project ' } });
    clickDialog('save');
    await screen.findByText(first.name);
    expect(researchGraphs.create).toHaveBeenCalledWith('topic', first.name, pins);
    auth.user = { id: 'bob' };
    view.rerender(<Reader />);
    expect(screen.queryByText(first.name)).toBeNull();
    auth.user = { id: 'alice' };
    view.rerender(<Reader />);
    expect(screen.getByText(first.name)).toBeInTheDocument();
  });

  it('separates the chosen ancestor from the latest version and preserves drafts on conflict', async () => {
    vi.mocked(researchGraphs.library).mockResolvedValue([latest]);
    vi.mocked(researchGraphs.history).mockResolvedValue([latest, first]);
    vi.mocked(researchGraphs.read).mockResolvedValue({ ...first, pins });
    vi.mocked(researchGraphs.append).mockRejectedValue({
      code: ErrorCode.DATABASE_CONSTRAINT_VIOLATION,
    });
    render(<Reader />);
    expect(screen.getByRole('dialog', { name: 'savedGraphs.library' })).toBeInTheDocument();
    fireEvent.click(await screen.findByText(first.name));
    fireEvent.click(await screen.findByText('savedGraphs.version1'));
    clickDialog('open');
    fireEvent.click(await screen.findByRole('button', { name: 'savedGraphs.newVersion' }));
    expect(researchGraphs.read).toHaveBeenCalledWith('g', 1);
    expect(opened).toHaveBeenCalledOnce();
    clickDialog('newVersion');
    await screen.findByText('savedGraphs.conflict');
    expect(researchGraphs.append).toHaveBeenCalledWith('g', 2, 1, pins);
    expect(JSON.parse(sessionStorage.getItem(guest + ':alice')!)).toMatchObject({
      pins,
      base: { number: 1, latest: 2 },
    });
    clickDialog('copy');
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });
});
