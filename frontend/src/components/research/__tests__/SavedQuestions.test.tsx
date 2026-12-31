import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import type { Question } from '../../../api/researchQuestions';
import { QuestionDetail } from '../SavedQuestions';
import { restoredPath } from '../neighbours';
import { questionCitations } from '../workGraph';

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

const note: Question = {
  id: 'q',
  number: 2,
  via: 'common',
  text: 'Question?',
  created_at: '2026-01-01',
  changed: false,
  previous_id: null,
  focus: 'pmid:29220534',
  evidence: [
    {
      pin: { relation: 'b', claim: 'first', revision: '1', source: 'jin' },
      title: 'Review 1',
      source_revision: 's1',
      year: 2026,
      passage: null,
      url: 'https://pubmed.ncbi.nlm.nih.gov/41919066/',
    },
    {
      pin: { relation: 'a', claim: 'second', revision: '2', source: 'valera' },
      title: 'Review 2',
      source_revision: 's2',
      year: 2022,
      passage: null,
      url: 'https://pubmed.ncbi.nlm.nih.gov/36011540/',
    },
  ],
};
function show(question: Question) {
  render(
    <MemoryRouter>
      <QuestionDetail question={question} close={vi.fn()} onEdit={vi.fn()} />
    </MemoryRouter>,
  );
}
describe('reopening a private question', () => {
  it('rebinds both original citations only when the complete anchors remain selected', () => {
    const [a, b] = note.evidence.map((e) => e.pin);
    const pins = [b, { ...b, relation: 'middle' }, a];
    expect(questionCitations(note, pins)).toEqual([3, 1]);
    expect(questionCitations({ ...note, changed: true }, pins)).toBeUndefined();
    expect(questionCitations(note, [b])).toBeUndefined();
    for (const key of ['claim', 'relation', 'source', 'revision']) {
      expect(questionCitations(note, [b, { ...a, [key]: 'new' }])).toBeUndefined();
    }
  });
  it('restores the ordered pair through the exact shared participant without leaking the wording', () => {
    const initial = new URLSearchParams(
      'topic=acupuncture&opposed=1&work=1&review=other&branch=old',
    );
    const params = restoredPath(initial, note)!;
    expect(Object.fromEntries(params.entries())).toEqual({
      topic: 'acupuncture',
      claim: 'first',
      relation: 'b',
      via: 'common',
      branch: 'a',
    });
    show(note);
    expect(screen.getByRole('link', { name: /Karatay/ })).toHaveAttribute(
      'href',
      'https://pubmed.ncbi.nlm.nih.gov/29220534/',
    );
    fireEvent.click(screen.getByText('leads.edit'));
    expect(screen.getByRole('textbox')).toHaveValue(note.text);
  });
  it('shows the current evidence numbers on the original passages', () => {
    render(
      <MemoryRouter>
        <QuestionDetail
          question={note}
          citationLabel="Selected"
          numbers={[3, 1]}
          close={vi.fn()}
          onEdit={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText(/\[3\] · 2026 Review 1/)).toBeVisible();
    expect(screen.getByText(/\[1\] · 2022 Review 2/)).toBeVisible();
  });
  it('retains the original references and withholds the route after a change', () => {
    const changed = { ...note, changed: true };
    expect(restoredPath(new URLSearchParams(), changed)).toBeUndefined();
    show(changed);
    expect(screen.getByText('leads.changed')).toBeVisible();
    expect(screen.queryByText('leads.reopen')).toBeNull();
    expect(screen.queryByText('leads.edit')).toBeNull();
    expect(screen.getAllByText(/Review 2/)[0]).toBeInTheDocument();
  });
  it('never substitutes an unrelated report for a missing focus', () => {
    show({ ...note, focus: 'pmid:99' });
    expect(screen.getByText(/leads.lost/)).toBeVisible();
    expect(screen.queryByRole('link', { name: /Karatay/ })).toBeNull();
  });
});
