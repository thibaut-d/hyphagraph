import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { researchReviews, type ReviewDetail } from '../../../api/researchReviews';
import { researchGraphs, type Preparation } from '../../../api/researchGraphs';
import { Reviews } from '../Reviews';
import { ImpactQueue } from '../EvidenceImpact';
import { Dossier } from '../EditorialTasks';

vi.mock('../../../auth/AuthContext', () => ({
  useAuthContext: () => ({ user: { id: 'viewer' }, loading: false }),
}));
vi.mock('../../../api/inferences', () => ({
  getInferenceForEntity: async () => ({
    entity_id: 'topic',
    relations_by_kind: {
      treats: [
        {
          id: 'r',
          source_id: 's',
          roles: [{ relation_revision_id: 'v' }],
          evidence_context: { assertion_text: 'Extracted claim' },
          passage: {
            assessment: 'conflict',
            relation_revision_id: 'v',
            block: 'sec',
            url: 'https://example.org/#sec',
            note: { en: 'Check scope' },
            excerpt: 'Original words',
          },
        },
      ],
    },
  }),
}));
vi.mock('../../../api/researchGraphs', () => ({
  researchGraphs: {
    preparation: vi.fn().mockResolvedValue({ issue: 'missing', omitted: 0 }),
    reassess: vi.fn(),
    history: vi.fn(),
    read: vi.fn(),
  },
}));
vi.mock('../../../api/researchReviews', () => ({
  researchReviews: {
    read: vi.fn(),
    decide: vi.fn(),
    card: vi.fn(),
    correct: vi.fn(),
    compare: vi.fn(),
    assess: vi.fn(),
  },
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

const changedVersion = {
  ...item.version,
  changes: [
    {
      source_id: 's',
      title: 'Revised review',
      year: 2022,
      previous_date: '2026-01-01',
      current_date: '2026-01-02',
      previous: 'old',
      current: 'new',
      fields: ['document'],
      finding_changed: false,
      reselect: false,
      selected: ['r'],
      omitted: [],
    },
  ],
};

const linkedVersion = {
  ...item.version,
  readings: [
    {
      request_id: null,
      wording: 'Last visit per trial',
      support: { label: 'Table 1 and supplement' },
      evidence: {
        entity_id: 'topic',
        pin: item.version.pins[0],
        source_revision: 'edition',
        title: 'Study report',
        original: 'Original value',
        passage: null,
      },
    },
  ],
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
  it('checks the article, then records graph clearance and an independent card assessment', async () => {
    const version = {
      ...item.version,
      number: 2,
      field_edits: [
        {
          evidence: linkedVersion.readings[0].evidence,
          original: 'After treatment',
          field: 'timeframe' as const,
          value: 'After first visit',
          reason: 'Visit dates',
          support: { label: 'Table 1' },
          opinion_token: 'opinion',
          review_id: 'parent',
          reviewer_id: 'viewer',
          author_id: 'author',
          based_on: 1,
          previous_source: 'old',
          created_at: item.submitted_at,
        },
      ],
    };
    const prior = {
      id: 'prior',
      question: 'Which endpoint?',
      scope: 'Trials',
      wording: 'Last visit',
      limits: 'Starts vary',
      number: 1,
      graph_version: 1,
      review_id: 'parent',
    };
    const context = {
      token: 'check',
      fragments: { r: [{ row: 'First trial', excerpt: 'first session' }] },
      prior_cards: [prior],
      recorded: null,
    };
    await open({ ...item, version, field_review: context });
    expect(screen.queryByText('reviewGraph.record')).toBeNull();
    fireEvent.click(screen.getByText('fieldCheck.start'));
    expect(await screen.findByText('first session')).toBeVisible();
    expect(screen.getByText('fieldCheck.toGraph')).toBeDisabled();
    fireEvent.click(screen.getByLabelText('fieldCheck.confirm'));
    fireEvent.click(screen.getByText('fieldCheck.toGraph'));
    fireEvent.click(screen.getByLabelText('fieldCheck.ready'));
    fireEvent.change(screen.getByLabelText('fieldCheck.why'), { target: { value: 'Dates match' } });
    fireEvent.click(screen.getByText('fieldCheck.toCard'));
    expect(screen.getByText('Starts vary')).toBeVisible();
    expect(screen.getByText('fieldCheck.record')).toBeDisabled();
    fireEvent.click(screen.getByLabelText('fieldCheck.revise'));
    fireEvent.change(screen.getByLabelText('fieldCheck.whyCard'), {
      target: { value: 'Explain timing' },
    });
    fireEvent.click(screen.getByText('fieldCheck.record'));
    await waitFor(() =>
      expect(researchReviews.decide).toHaveBeenCalledWith(
        'review',
        'ready',
        'Dates match',
        undefined,
        undefined,
        ['r'],
        {
          token: 'check',
          checked_relations: ['r'],
          assessments: [{ draft: 'prior', verdict: 'revise', reason: 'Explain timing' }],
        },
      ),
    );
  });

  it('asks the reviewer to explicitly clear a reading without disclosing unrelated exchanges', async () => {
    await open({ ...item, version: linkedVersion });
    expect(screen.getByText('Last visit per trial')).toBeVisible();
    expect(screen.queryByText('selectionReading.exchange')).toBeNull();
    fireEvent.click(screen.getByLabelText('selectionReading.clear'));
    fireEvent.change(screen.getByLabelText('reviewGraph.reason'), {
      target: { value: 'Checked the source' },
    });
    fireEvent.click(screen.getByText('reviewGraph.record'));
    await waitFor(() =>
      expect(researchReviews.decide).toHaveBeenCalledWith(
        item.id,
        'ready',
        'Checked the source',
        undefined,
        ['r'],
      ),
    );
  });
  it('counts each selection once and only exposes a visible card', () => {
    const second = { ...changedVersion, graph_id: 'other', name: 'Another graph' };
    render(
      <MemoryRouter>
        <ImpactQueue
          library={[changedVersion, second]}
          items={[{ ...item, version: changedVersion, has_card: true }]}
        />
      </MemoryRouter>,
    );
    expect(screen.getAllByText(/Revised review/)).toHaveLength(1);
    expect(screen.getAllByText('impact.inspect')).toHaveLength(2);
    expect(screen.getAllByText('impact.card')).toHaveLength(1);
  });
  it('keeps generation closed for an outdated private dossier', async () => {
    const snapshot = {
      ...changedVersion,
      can_reassess: true,
      changes: changedVersion.changes.map((change) => ({
        ...change,
        previous_date: '2026-12-27T00:01:00Z',
        current_date: '2026-12-27T23:59:00Z',
      })),
    };
    vi.mocked(researchGraphs.history).mockResolvedValueOnce([snapshot]);
    vi.mocked(researchGraphs.read).mockResolvedValueOnce(snapshot);
    render(
      <MemoryRouter>
        <Dossier id={snapshot.graph_id} />
      </MemoryRouter>,
    );
    expect(await screen.findByText('impact.start')).toBeVisible();
    expect(screen.getByText('impact.sameDay')).toBeVisible();
    expect(screen.queryByText('impact.dates')).toBeNull();
    expect(researchGraphs.preparation).not.toHaveBeenCalled();
  });
  it('requires an explicit owner action before creating the successor', async () => {
    const start = vi.mocked(researchGraphs.reassess).mockResolvedValueOnce({
      ...item.version,
      number: 2,
    });
    const version = { ...changedVersion, can_reassess: true };
    await open({ ...item, version, received: false, changed: true });
    expect(screen.getByText('impact.dates')).toBeVisible();
    fireEvent.click(screen.getByText('impact.start'));
    expect(start).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('impact.create'));
    await waitFor(() => expect(start).toHaveBeenCalledWith(version));
  });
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
  it('submits only the private interpretation and retains edits on conflict', async () => {
    await open({
      ...item,
      received: false,
      can_correct: true,
      passage_hold: true,
      action: 'revise',
      decision: {
        actor_id: 'peer',
        reason: 'Check the subgroup',
        action: 'revise',
        created_at: item.submitted_at,
      },
    });
    fireEvent.click(screen.getByText('correction.open'));
    expect(screen.getByText('Extracted claim')).toBeVisible();
    expect(screen.getByText('Original words')).toBeVisible();
    const send = screen.getByText('correction.send');
    expect(send).toBeDisabled();
    const editor = screen.getByRole('textbox');
    fireEvent.change(editor, { target: { value: 'Extracted claim' } });
    expect(send).toBeDisabled();
    fireEvent.change(editor, { target: { value: ' New text ' } });
    vi.mocked(researchReviews.correct).mockRejectedValueOnce(new Error('Conflict'));
    fireEvent.click(send);
    await screen.findByText('correction.failed');
    expect(editor).toHaveValue(' New text ');
    expect(researchReviews.correct).toHaveBeenCalledWith('review', [
      { relation: 'r', wording: 'New text' },
    ]);
  });
  it('binds a corrected clearance to its parent request', async () => {
    const corrected = {
      ...item,
      correction: {
        parent_id: 'parent',
        items: [
          {
            relation: 'r',
            original: 'Old',
            wording: 'New',
            passage: { doi: 'test', excerpt: 'Words', note: { en: 'Check' } },
          },
        ],
      },
    } as ReviewDetail;
    await open(corrected);
    expect(screen.queryByLabelText('reviewGraph.allow')).toBeNull();
    fireEvent.click(screen.getByText('correction.compare'));
    expect(screen.getByText('Old')).toBeVisible();
    fireEvent.click(screen.getByLabelText('correction.accept'));
    fireEvent.change(screen.getByLabelText('reviewGraph.reason'), {
      target: { value: 'Reviewed' },
    });
    vi.mocked(researchReviews.decide).mockResolvedValue(corrected);
    fireEvent.click(screen.getByText('reviewGraph.record'));
    await waitFor(() =>
      expect(researchReviews.decide).toHaveBeenCalledWith('review', 'ready', 'Reviewed', 'parent'),
    );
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

describe('edition comparison', () => {
  const pair = { relation: 'r', selected: true, previous: 'v', current: 'v' };
  const boundary = {
    source: 's',
    previous: 'old',
    current: 'new',
    draft: draft.id,
    findings: [pair],
  };
  const extraction = {
    assertion: 'Text in import',
    statistic: 'Estimate',
    direction: 'supports',
    timeframe: 'Final visit',
    measure: null,
    comparator: null,
    population: null,
  };
  const comparison = {
    boundary,
    token: 'stamp',
    opinion: null,
    before: { length: 5, changed_length: 0, excerpt: '' },
    after: { length: 19, changed_length: 14, excerpt: 'Text in import' },
    findings: [
      {
        ...pair,
        before: extraction,
        after: extraction,
        matched_before: false,
        matched_after: true,
      },
    ],
  };
  const testItem = { ...clearance, changed: true, version: changedVersion, cards: [draft] };
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(researchReviews.compare).mockResolvedValue(comparison);
  });
  it('keeps graph and card advice separate and never approves either', async () => {
    const opinion = {
      graph: 'retain' as const,
      card: 'revise' as const,
      reason: 'Timing',
      token: 'stamp',
    };
    vi.mocked(researchReviews.assess).mockResolvedValue({
      ...comparison,
      opinion: { ...opinion, boundary, actor_id: 'viewer', created_at: item.submitted_at },
    });
    await cardPage(testItem);
    fireEvent.click(screen.getByText('compareEvidence.open'));
    await screen.findByText(/compareEvidence.matched/);
    fireEvent.click(screen.getByText('compareEvidence.impact'));
    expect(screen.getByText('Estimate')).toBeVisible();
    fireEvent.click(screen.getByText('compareEvidence.advice'));
    fireEvent.click(screen.getAllByText('compareEvidence.retain')[0]);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Timing' } });
    expect(screen.getByText('compareEvidence.save')).toBeDisabled();
    fireEvent.click(screen.getAllByText('compareEvidence.revise')[1]);
    fireEvent.click(screen.getByText('compareEvidence.source'));
    fireEvent.click(screen.getByText('compareEvidence.advice'));
    expect(screen.getByRole('textbox')).toHaveValue('Timing');
    fireEvent.click(screen.getByText('compareEvidence.save'));
    await screen.findByText('compareEvidence.saved');
    expect(researchReviews.assess).toHaveBeenCalledWith(item.id, 's', opinion);
    expect(researchReviews.card).not.toHaveBeenCalled();
    expect(researchReviews.decide).not.toHaveBeenCalled();
  });
  it('allows the author to inspect the comparison without writing an opinion', async () => {
    await cardPage({ ...testItem, received: false });
    fireEvent.click(screen.getByText('compareEvidence.open'));
    fireEvent.click(await screen.findByText('compareEvidence.advice'));
    expect(screen.getByText('compareEvidence.waiting')).toBeVisible();
    expect(screen.queryByText('compareEvidence.save')).toBeNull();
  });
});

describe('practitioner wording', () => {
  beforeEach(() => vi.clearAllMocks());
  it('shows the linked model and edited field names without fetching a private proposal', async () => {
    await cardPage({
      ...clearance,
      card_stage: 'submitted',
      cards: [
        {
          ...draft,
          ai_run_id: 'first-run',
          ai_model: 'recorded-model',
          ai_changed_fields: ['wording', 'limits'],
        },
      ],
    });
    fireEvent.click(screen.getByText('reviewGraph.trace', { selector: 'summary' }));
    expect(screen.getByText(/recorded-model · first-run/)).toBeVisible();
    expect(
      screen.getByText(
        'practitionerCard.changedFields · practitionerCard.wording, practitionerCard.limits',
      ),
    ).toBeVisible();
    expect(researchGraphs.preparation).not.toHaveBeenCalled();
  });
  it('distinguishes unchanged AI wording from an unavailable comparison', async () => {
    await cardPage({
      ...clearance,
      card_stage: 'submitted',
      cards: [{ ...draft, ai_run_id: 'run', ai_model: 'recorded-model', ai_changed_fields: [] }],
    });
    fireEvent.click(screen.getByText('reviewGraph.trace', { selector: 'summary' }));
    expect(screen.getByText('practitionerCard.unchanged')).toBeVisible();
  });
  it('keeps the original AI run when the author edits and cites a cleared reading', async () => {
    const author = {
      ...clearance,
      version: linkedVersion,
      received: false,
      author_id: 'viewer',
      reviewer_id: 'peer',
    };
    const card = { question: 'Sleep?', scope: 'Adults', wording: 'Initial', limits: 'One study' };
    vi.mocked(researchGraphs.preparation).mockResolvedValueOnce({
      issue: null,
      run_id: 'run',
      model: 'test',
      omitted: 0,
      question: card.question,
      proposal: { entry: 'treatment', card, citations: [] },
      created_at: item.submitted_at,
    } satisfies Preparation);
    await cardPage(author);
    fireEvent.click(await screen.findByText('preparation.apply'));
    const field = screen.getByLabelText(/practitionerCard.wording/);
    expect(field).toHaveValue('Initial');
    fireEvent.change(field, { target: { value: 'My correction' } });
    fireEvent.click(screen.getByText('selectionReading.limits'));
    vi.mocked(researchReviews.card).mockResolvedValue(author);
    fireEvent.click(screen.getByText('practitionerCard.save'));
    await waitFor(() =>
      expect(researchReviews.card).toHaveBeenCalledWith(item.id, {
        action: 'save',
        previous: null,
        ...card,
        wording: 'My correction',
        limits: 'One study\nLast visit per trial',
        citations: [{ relation: 'r', field: 'limits' }],
        ai_run_id: 'run',
      }),
    );
  });

  it('keeps the exact citation on a paraphrased limitation and shows the original in history', async () => {
    const author = { ...clearance, received: false, version: linkedVersion };
    await cardPage(author);
    fireEvent.click(screen.getByText('selectionReading.limits'));
    expect(screen.getByDisplayValue('Last visit per trial')).toBeVisible();
    for (const [name, value] of Object.entries({
      question: 'Timing?',
      wording: 'From this report',
      scope: 'Adults',
      limits: 'Final assessment',
    })) {
      fireEvent.change(screen.getByLabelText(new RegExp('practitionerCard.' + name)), {
        target: { value },
      });
    }
    expect(screen.getByText('selectionReading.adapt')).toBeVisible();
    fireEvent.click(screen.getByText('practitionerCard.save'));
    await waitFor(() =>
      expect(researchReviews.card).toHaveBeenCalledWith(
        item.id,
        expect.objectContaining({
          limits: 'Final assessment',
          citations: [{ relation: 'r', field: 'limits' }],
        }),
      ),
    );
  });
  it('resolves a historical citation against the cleared selection', async () => {
    await cardPage({
      ...clearance,
      version: linkedVersion,
      cards: [
        { ...draft, id: 'next', number: 2 },
        { ...draft, citations: [{ relation: 'r', field: 'limits' }] },
      ],
    });
    fireEvent.click(screen.getByText('practitionerCard.history'));
    expect(screen.getByText('Last visit per trial')).toBeVisible();
    fireEvent.click(screen.getByText('selectionReading.trace'));
    expect(screen.getByText('Original value')).toBeVisible();
    expect(screen.getByText('Table 1 and supplement')).toBeVisible();
  });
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
  it('publishes the current version only after confirmation, using the suggested entry', async () => {
    const review = {
      ...clearance,
      received: false,
      publishable: true,
      cards: [
        { ...draft, submitted_at: null, ai_run_id: 'run', suggested_entry: 'followup' as const },
      ],
    };
    await cardPage(review);
    expect(screen.getByText('care.warning')).toBeVisible();
    fireEvent.click(screen.getByText('publication.start'));
    expect(screen.getByText('publication.explain')).toBeVisible();
    expect(researchReviews.card).not.toHaveBeenCalled();
    vi.mocked(researchReviews.card).mockResolvedValue(review);
    fireEvent.click(screen.getByText('publication.confirm'));
    await waitFor(() =>
      expect(researchReviews.card).toHaveBeenCalledWith(item.id, {
        action: 'publish',
        draft_id: draft.id,
        entry: 'followup',
        replaces: null,
      }),
    );
  });
  it('lets the author withdraw a stale version without republishing it', async () => {
    const review = {
      ...clearance,
      received: false,
      changed: true,
      cards: [draft],
      publication: { id: 'public', entry: 'diagnosis' as const, number: 1 },
    };
    await cardPage(review);
    expect(screen.queryByText('publication.start')).toBeNull();
    vi.mocked(researchReviews.card).mockResolvedValue(review);
    fireEvent.click(screen.getByText('publication.withdraw'));
    await waitFor(() =>
      expect(researchReviews.card).toHaveBeenCalledWith(item.id, {
        action: 'withdraw',
        publication_id: 'public',
      }),
    );
  });
  it('keeps corrections available while approval lacks an independent check', async () => {
    await cardPage({ ...clearance, cards: [draft], card_stage: 'submitted' });
    expect(screen.getByText('qualification.required')).toBeVisible();
    expect(screen.getByLabelText('practitionerCard.approve')).toBeDisabled();
    expect(screen.queryByLabelText('publication.confirmHuman')).toBeNull();
    fireEvent.click(screen.getByLabelText('practitionerCard.revise'));
    fireEvent.change(screen.getByLabelText('reviewGraph.reason'), { target: { value: 'Scope?' } });
    expect(screen.getByText('practitionerCard.record')).toBeEnabled();
  });
  it('preserves the prior decision but restores the warning when verification lapses', async () => {
    await cardPage({
      ...clearance,
      card_stage: 'approve',
      cards: [
        {
          ...draft,
          ai_run_id: 'run',
          qualification_current: false,
          decision: {
            draft_id: draft.id,
            action: 'approve',
            human_confirmed: true,
            reason: 'Document checked',
            actor_id: 'viewer',
            created_at: item.submitted_at,
          },
        },
      ],
    });
    expect(screen.getByText('qualification.historical')).toBeVisible();
    expect(screen.queryByText('practitionerCard.unchanged')).toBeNull();
    expect(screen.queryByText(/practitionerCard.changedFields/)).toBeNull();
    expect(screen.getByText('care.warning')).toBeVisible();
    expect(screen.getByText('Document checked')).toBeVisible();
  });
  it.each([false, true])(
    'requires a distinct reason for the exact submitted text with confirmation %s',
    async (human) => {
      const review = {
        ...clearance,
        cards: [{ ...draft, qualification_current: true }],
        card_stage: 'submitted' as const,
      };
      await cardPage(review);
      const record = screen.getByText('practitionerCard.record');
      expect(record).toBeDisabled();
      fireEvent.click(screen.getByLabelText('practitionerCard.approve'));
      expect(screen.queryByText('publication.start')).toBeNull();
      expect(screen.getByLabelText('publication.confirmHuman')).not.toBeChecked();
      if (human) fireEvent.click(screen.getByLabelText('publication.confirmHuman'));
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
          ...(human && { human_confirmed: true }),
        }),
      );
    },
  );

  it('connects the changed publication to the cited section and blocks editorial actions', async () => {
    await cardPage({
      ...clearance,
      version: { ...linkedVersion, changes: changedVersion.changes },
      changed: true,
      cards: [{ ...draft, citations: [{ relation: 'r', field: 'limits' }] }],
    });
    expect(screen.getByText('impact.cardHold')).toBeVisible();
    expect(screen.getByText('impact.section')).toBeVisible();
    expect(screen.getByText('impact.wait')).toBeVisible();
    expect(screen.queryByText('impact.start')).toBeNull();
    expect(screen.queryByText('practitionerCard.record')).toBeNull();
    expect(screen.queryByText('practitionerCard.edit')).toBeNull();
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
