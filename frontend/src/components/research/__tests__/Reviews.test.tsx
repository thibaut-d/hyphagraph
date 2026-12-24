import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { researchReviews, type ReviewDetail } from '../../../api/researchReviews';
import { Reviews } from '../Reviews';

vi.mock('../../../auth/AuthContext', () => ({
  useAuthContext: () => ({ user: { id: 'viewer' }, loading: false }),
}));
vi.mock('../../../api/inferences', () => ({
  getInferenceForEntity: async () => ({ entity_id: 'topic' }),
}));
vi.mock('../../../api/researchReviews', () => ({
  researchReviews: { read: vi.fn(), decide: vi.fn(), card: vi.fn() },
  reviewPath: () => '/?review=review',
}));
vi.mock('../workGraph', () => ({
  resolveSelection: async () => ({ rows: [{}], groups: [], stale: [] }),
}));
vi.mock('../WorkSummary', () => ({
  ResolvedSummary: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

const item: ReviewDetail = {
  id: 'review',
  cards: [],
  card_stage: null,
  question: 'Both studies?',
  received: true,
  submitted_at: '2026-01-01T10:00:00Z',
  author_id: 'author',
  reviewer_id: 'viewer',
  action: null,
  decision: null,
  changed: false,
  version: {
    graph_id: 'graph',
    entity_id: 'topic',
    name: 'Sleep',
    number: 1,
    based_on: null,
    created_at: '2026-01-01T09:00:00Z',
    count: 1,
    pins: [{ claim: 'c', relation: 'r', revision: 'v', source: 's' }],
  },
};

async function open(data: ReviewDetail) {
  vi.mocked(researchReviews.read).mockResolvedValue(data);
  render(
    <MemoryRouter>
      <Reviews id={item.id} />
    </MemoryRouter>,
  );
  await screen.findByText(item.question);
}

describe('reviewing a submitted version', () => {
  beforeEach(() => vi.clearAllMocks());
  it('only offers correction when the selected passage conflicts', async () => {
    await open({ ...item, passage_hold: true });
    expect(screen.getByText('passage.hold')).toBeVisible();
    expect(screen.queryByLabelText('reviewGraph.allow')).toBeNull();
    expect(screen.getByLabelText('reviewGraph.ask')).toBeEnabled();
  });
  it('requires an explicit choice and a reason, then reads the recorded decision', async () => {
    await open(item);
    const record = screen.getByText('reviewGraph.record');
    expect(record).toBeDisabled();
    fireEvent.click(screen.getByLabelText('reviewGraph.ask'));
    expect(record).toBeDisabled();
    fireEvent.change(screen.getByLabelText('reviewGraph.reason'), {
      target: { value: ' Include the second study ' },
    });
    const decided: ReviewDetail = {
      ...item,
      action: 'revise',
      decision: {
        action: 'revise',
        actor_id: 'viewer',
        created_at: item.submitted_at,
        reason: 'Include the second study',
      },
    };
    vi.mocked(researchReviews.decide).mockResolvedValue(decided);
    vi.mocked(researchReviews.read).mockResolvedValue(decided);
    fireEvent.click(record);
    await waitFor(() =>
      expect(researchReviews.decide).toHaveBeenCalledWith(
        item.id,
        'revise',
        'Include the second study',
      ),
    );
    await screen.findByText('reviewGraph.revise');
    expect(screen.queryByText('reviewGraph.record')).toBeNull();
  });
  it('offers only a return for correction after an evidence change', async () => {
    await open({ ...item, changed: true });
    expect(screen.getByText('reviewGraph.changed')).toBeInTheDocument();
    expect(screen.queryByText('reviewGraph.allow')).toBeNull();
    expect(screen.getByLabelText('reviewGraph.ask')).toBeInTheDocument();
  });
  it('keeps the author outside the decision form', async () => {
    await open({ ...item, received: false, author_id: 'viewer', reviewer_id: 'peer' });
    expect(screen.queryByText('reviewGraph.record')).toBeNull();
    expect(screen.getByText('reviewGraph.workspace')).toBeInTheDocument();
  });
});

const clearance = {
  ...item,
  action: 'ready' as const,
  decision: {
    action: 'ready' as const,
    reason: 'Proceed',
    actor_id: 'viewer',
    created_at: item.submitted_at,
  },
};
const draft = {
  id: 'draft-1',
  question: 'Which outcomes?',
  scope: 'Adults',
  wording: 'Extracted finding',
  limits: 'Small sample',
  submitted_at: item.submitted_at,
  created_at: item.submitted_at,
  clearance_id: 'clearance',
  number: 1,
  author_id: 'author',
  decision: null,
};

async function cardPage(data: ReviewDetail) {
  vi.mocked(researchReviews.read).mockResolvedValue(data);
  render(
    <MemoryRouter initialEntries={['/?review=review&card=1']}>
      <Reviews id={item.id} />
    </MemoryRouter>,
  );
  await screen.findByText('practitionerCard.title');
}

describe('practitioner wording', () => {
  beforeEach(() => vi.clearAllMocks());
  it('requires all fields and stores a private proposal before sharing', async () => {
    const author = { ...clearance, received: false, author_id: 'viewer', reviewer_id: 'peer' };
    await cardPage(author);
    const save = screen.getByText('practitionerCard.save');
    expect(save).toBeDisabled();
    expect(screen.queryByText('practitionerCard.submit')).toBeNull();
    const text = {
      question: 'Who?',
      scope: 'Adults',
      wording: 'From the reviewed report',
      limits: 'Population',
    };
    for (const [name, value] of Object.entries(text)) {
      fireEvent.change(screen.getByLabelText(new RegExp('practitionerCard.' + name)), {
        target: { value },
      });
    }
    vi.mocked(researchReviews.card).mockResolvedValue(author);
    fireEvent.click(save);
    await waitFor(() =>
      expect(researchReviews.card).toHaveBeenCalledWith(item.id, {
        action: 'save',
        previous: null,
        ...text,
      }),
    );
  });
  it('requires a distinct reason for the exact submitted text', async () => {
    const review = { ...clearance, cards: [draft], card_stage: 'submitted' as const };
    await cardPage(review);
    const record = screen.getByText('practitionerCard.record');
    expect(record).toBeDisabled();
    fireEvent.click(screen.getByLabelText('practitionerCard.approve'));
    expect(record).toBeDisabled();
    fireEvent.change(screen.getByLabelText('reviewGraph.reason'), {
      target: { value: ' Wording checked ' },
    });
    vi.mocked(researchReviews.card).mockResolvedValue(review);
    fireEvent.click(record);
    await waitFor(() =>
      expect(researchReviews.card).toHaveBeenCalledWith(item.id, {
        action: 'approve',
        draft_id: draft.id,
        reason: 'Wording checked',
      }),
    );
  });
  it('shows only history after drift and suppresses active approval', async () => {
    await cardPage({
      ...clearance,
      cards: [
        {
          ...draft,
          decision: {
            draft_id: draft.id,
            reason: 'Previously checked',
            action: 'approve',
            actor_id: 'viewer',
            created_at: item.submitted_at,
          },
        },
      ],
      changed: true,
    });
    expect(screen.getByText('practitionerCard.blocked')).toBeInTheDocument();
    expect(screen.getByText('Previously checked')).toBeInTheDocument();
    expect(screen.queryByText('practitionerCard.status.approve')).toBeNull();
    expect(screen.queryByText('practitionerCard.record')).toBeNull();
  });
});
