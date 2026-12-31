import { useState } from 'react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { cleanup, render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { WorkbenchView } from '../WorkbenchView';
import { mockWorkbench } from '../../workbench/fixtures';
import { ManualWorkspace } from '../../workbench/ManualWorkspace';
import { recordLink, startDraft } from '../../workbench/manual';
import { AppThemeProvider } from '../../theme';
import { journeyButton, journeyOptions } from './workbenchJourney';

vi.unmock('react-i18next');
afterEach(() => cleanup());
async function start() {
  render(
    <AppThemeProvider>
      <WorkbenchView />
    </AppThemeProvider>,
  );
  await screen.findByText('When might a doctor seek specialist advice?');
}
function click(name: string) {
  fireEvent.click(journeyButton(name));
}

describe('Workbench user paths', journeyOptions, () => {
  it('keeps search and both readings free of editing tasks and reuses the question in the workspace', async () => {
    await start();
    click('Change question');
    const picker = within(screen.getByRole('dialog'));
    expect(
      picker.queryByRole('button', { name: /Create a graph|Card versions|Guided example/ }),
    ).toBeNull();
    fireEvent.click(picker.getByRole('button', { name: /Can acupuncture/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const question = screen.getByRole('heading', { level: 1 }).textContent;
    for (const mode of ['Card · Practitioner', 'Evidence · Researcher']) {
      click(mode);
      expect(screen.queryByRole('button', { name: 'Compare drafts' })).toBeNull();
      expect(screen.queryByText(/Check card wording/)).toBeNull();
    }
    fireEvent.click(screen.getByRole('tab', { name: 'Hypergraph' }));
    click('Workspace');
    expect(screen.queryByRole('button', { name: 'Compare drafts' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: /^Review/ }));
    expect(screen.queryByText('Document this question')).toBeNull();
    expect(screen.getByRole('button', { name: 'Compare drafts' })).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: /^Contribute/ }));
    click('Document this question');
    expect(screen.getByRole('textbox')).toHaveValue(question);
    click('Close');
    click('Evidence · Researcher');
    expect(screen.getByRole('tab', { name: 'Hypergraph' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toEqual(question);
  });

  it('keeps the practitioner edition and review context when exploring the impact graph', async () => {
    await start();
    click('Workspace');
    fireEvent.click(screen.getByRole('tab', { name: /^Review/ }));
    fireEvent.click(screen.getByText('Guided exercises'));
    click('Acupuncture · Card versions');
    const dialog = () => within(screen.getByRole('dialog'));
    const button = (name: string | RegExp) => dialog().getByRole('button', { name });
    const tap = (name: string | RegExp) => fireEvent.click(button(name));
    tap('Current card');
    const before = screen.getByRole('dialog').textContent;
    tap('Editorial review');
    tap('Simulate an incoming study');
    tap('View impact on the graph');
    tap(/Explain benefits/);
    tap('Decide next steps');
    tap('Keep wording');
    expect(button('Record assessment')).toBeDisabled();
    fireEvent.change(dialog().getByRole('textbox'), { target: { value: 'Separate outcomes' } });
    tap('Current card');
    expect(screen.getByRole('dialog').textContent).toBe(before);
    tap('Editorial review');
    expect(dialog().getByRole('textbox')).toHaveValue('Separate outcomes');
    tap('Record assessment');
    expect(button(/Explain benefits/)).toHaveTextContent('Retained');
    tap(/Acupuncture and fatigue/);
    tap('Check source · Jin et al. · 2026');
    expect(dialog().getAllByRole('link', { name: /PubMed/ })).toHaveLength(2);
    tap('Back');
    tap('Decide next steps');
    tap('Request revision');
    fireEvent.change(dialog().getByRole('textbox'), { target: { value: 'Clarify the subgroup' } });
    tap('Record assessment');
    expect(button(/Explain benefits/)).toHaveTextContent('Recheck');
    tap('Review the benefits');
    expect(dialog().getByText(/New assessment for “Acupuncture and fatigue”/)).toBeVisible();
    tap('Show graph');
    tap(/Acupuncture and pain/);
    tap('Compare editions');
    tap('Review this change');
    expect(dialog().queryByRole('checkbox')).toBeNull();
    tap('Current card');
    expect(screen.getByRole('dialog').textContent).toBe(before);
  });

  it('pins the practitioner card during a simulated version review and after approval', async () => {
    await start();
    click('Workspace');
    fireEvent.click(screen.getByRole('tab', { name: /^Review/ }));
    fireEvent.click(screen.getByText('Guided exercises'));
    click('Acupuncture · Card versions');
    const dialog = () => within(screen.getByRole('dialog'));
    const tap = (name: string) => fireEvent.click(dialog().getByRole('button', { name }));
    tap('Current card');
    const before = screen.getByRole('dialog').textContent;
    tap('Editorial review');
    tap('Simulate an incoming study');
    tap('Current card');
    expect(screen.getByRole('dialog').textContent).toBe(before);
    tap('Editorial review');
    tap('Compare editions');
    tap('Review this change');
    expect(dialog().getByRole('button', { name: 'Record assessment' })).toBeDisabled();
    tap('Check source · Jin et al. · 2026');
    expect(dialog().getByRole('link', { name: /PubMed/ })).toHaveAttribute(
      'href',
      expect.stringContaining('41919066'),
    );
    tap('Back');
    fireEvent.click(dialog().getByRole('checkbox'));
    fireEvent.change(dialog().getByRole('textbox'), {
      target: { value: 'Controls are distinguished' },
    });
    tap('Record assessment');
    tap('Current card');
    expect(screen.getByRole('dialog').textContent).toBe(before);
    tap('Editorial review');
    tap('Prepare the switch');
    tap('Simulate the switch');
    expect(dialog().getByRole('link', { name: /Jin/ })).toBeVisible();
    expect(dialog().getByRole('button', { name: 'Sources and disagreements (4)' })).toBeVisible();
    tap('Editorial review');
    tap('Version history');
    tap('View edition 1');
    expect(dialog().queryByText(/Jin/)).toBeNull();
    expect(dialog().getByRole('button', { name: 'Sources and disagreements (3)' })).toBeVisible();
  });

  it('moves from manual consensus to a scoped practitioner preview and back without changing the corpus', async () => {
    const snapshot = JSON.stringify(await mockWorkbench.load());
    await start();
    click('Workspace');
    fireEvent.click(screen.getByText('Guided exercises'));
    click('Guided example · Acupuncture and consensus');
    click('Consensus');
    expect(screen.getByRole('figure')).toHaveTextContent('Results differ');
    expect(screen.getByRole('figure')).toHaveTextContent('Judged too small');
    click('Prepare card');
    expect(screen.getByRole('button', { name: 'Studies only' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    click('Preview practitioner card');
    const dialog = () => within(screen.getByRole('dialog'));
    expect(dialog().getByText(/1\.13 cm/)).toBeVisible();
    expect(dialog().queryByText(/France’s HAS/)).toBeNull();
    expect(dialog().queryByRole('link', { name: /R\.106/ })).toBeNull();
    click('Change card scope');
    click('France · HAS');
    click('Preview practitioner card');
    expect(dialog().getByText(/France’s HAS finds insufficient evidence/)).toBeVisible();
    expect(dialog().getByRole('link', { name: /R\.106/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=30'),
    );
    click('Sources and disagreements (3)');
    expect(dialog().getAllByRole('blockquote')).toHaveLength(3);
    click('Back to card');
    click('Back to consensus');
    click('Back to graph');
    expect(dialog().getByRole('button', { name: /M3 · Araya/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(JSON.stringify(await mockWorkbench.load())).toBe(snapshot);
  });

  it('keeps a second reading inside the manual draft and flags the held estimate', async () => {
    await start();
    click('Workspace');
    fireEvent.click(screen.getByText('Guided exercises'));
    click('Guided example · Acupuncture and consensus');
    click('Consensus');
    click('Prepare card');
    click('Preview practitioner card');
    click('Review');
    const dialog = () => within(screen.getByRole('dialog'));
    fireEvent.click(dialog().getByRole('button', { name: /Clinical importance/ }));
    click('Approve');
    expect(dialog().getByRole('button', { name: 'Record assessment' })).toBeDisabled();
    expect(dialog().queryByRole('checkbox')).toBeNull();
    fireEvent.click(dialog().getByRole('button', { name: /Check sources/ }));
    click('Back to wording');
    expect(dialog().getByRole('checkbox')).not.toBeChecked();
    click('Put on hold');
    fireEvent.change(dialog().getByRole('textbox'), { target: { value: 'Compare trial counts' } });
    click('Record assessment');
    click('Review history (1)');
    expect(dialog().getByText('Compare trial counts')).toBeVisible();
    click('Back to review');
    click('Back to card');
    expect(dialog().getByText('Clinical importance · On hold')).toBeVisible();
    expect(dialog().queryByText('Compare trial counts')).toBeNull();
  });

  it('can open the manual editor without rendering the prepared answer', async () => {
    const url = window.location.href;
    try {
      window.history.replaceState(null, '', '?compose=manual');
      render(
        <AppThemeProvider>
          <WorkbenchView />
        </AppThemeProvider>,
      );
      expect(await screen.findByText('What question do you want to document?')).toBeVisible();
      expect(screen.queryByText('When might a doctor seek specialist advice?')).toBeNull();
      expect(screen.getByRole('textbox')).toHaveValue('');
      click('Close');
      expect(await screen.findByText('When might a doctor seek specialist advice?')).toBeVisible();
    } finally {
      window.history.replaceState(null, '', url);
    }
  });
  it('creates a manual graph from an empty question and preserves its cited passage on resume', async () => {
    const snapshot = JSON.stringify(await mockWorkbench.load());
    await start();
    click('Workspace');
    click('Create a graph');
    const dialog = () => within(screen.getByRole('dialog'));
    const question = 'When can the physician seek advice?';
    const type = (index: number, value: string) =>
      fireEvent.change(dialog().getAllByRole('textbox')[index], { target: { value } });
    expect(dialog().getByRole('button', { name: 'Choose a source' })).toBeDisabled();
    type(0, question);
    click('Choose a source');
    expect(dialog().getByRole('button', { name: 'Use this passage' })).toBeDisabled();
    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: /Parcours de santé/ }));
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    expect(dialog().getByRole('link', { name: /Care levels/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=3'),
    );
    click('Use this passage');
    expect(
      dialog()
        .getAllByRole('textbox')
        .every((e) => (e as HTMLTextAreaElement).value === ''),
    ).toBe(true);
    expect(dialog().queryByText(/A0|Compare drafts/)).toBeNull();
    type(0, 'The physician');
    type(1, 'may request');
    expect(dialog().getByRole('button', { name: 'Create graph' })).toBeDisabled();
    type(2, 'specialist advice');
    type(3, 'Pain persists despite appropriate treatment.');
    click('Create graph');
    const graph = dialog().getByRole('figure');
    expect(graph).toHaveTextContent('may request');
    expect(graph).toHaveTextContent('Pain persists');
    expect(graph).not.toHaveTextContent('Haute Autorité');
    expect(dialog().getByRole('link')).toHaveAttribute('href', expect.stringContaining('#page=6'));
    click('Edit');
    type(1, 'may seek');
    click('Save changes');
    click('Close');
    fireEvent.click(screen.getByRole('button', { name: /Resume/ }));
    expect(dialog().getByRole('figure')).toHaveTextContent('may seek');
    expect(dialog().getByRole('figure')).not.toHaveTextContent('may request');
    const quotes = dialog().getAllByText(/Pour les douleurs rebelles/);
    expect(quotes).toHaveLength(2);
    expect(quotes[0]).toBeVisible();
    expect(quotes[1].closest('details')).not.toBeNull();
    expect(JSON.stringify(await mockWorkbench.load())).toBe(snapshot);
  });
  it('extends a manual statement with a cited choice and restores each source on selection', async () => {
    const sources = (await mockWorkbench.load()).manualPassages!;
    const initial = recordLink(
      {
        ...startDraft(),
        step: 'relation',
        question: 'Where can the physician seek advice?',
        passage: { origin: 'library', source: sources[0] },
        link: {
          subject: 'The physician',
          predicate: 'may seek',
          object: 'specialist advice',
          condition: 'Pain persists despite appropriate treatment.',
          exception: '',
        },
      },
      '2026-12-18T10:00:00Z',
    );
    function Author() {
      const [draft, update] = useState(initial);
      return <ManualWorkspace draft={draft} update={update} sources={sources} close={vi.fn()} />;
    }
    render(
      <AppThemeProvider>
        <Author />
      </AppThemeProvider>,
    );
    const dialog = () => within(screen.getByRole('dialog'));
    const type = (index: number, value: string) =>
      fireEvent.change(dialog().getAllByRole('textbox')[index], { target: { value } });
    click('Add a relationship');
    expect(screen.getByRole('dialog')).toHaveAccessibleName(
      'Where does the new relationship start?',
    );
    click('M1 specialist advice');
    expect(dialog().getByRole('button', { name: 'Use this passage' })).toBeDisabled();
    fireEvent.mouseDown(dialog().getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: /Parcours de santé/ }));
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    click('p. 6 · Options');
    click('Use this passage');
    type(0, 'from');
    type(1, 'Local pain service');
    click('Add an alternative');
    expect(dialog().getByRole('button', { name: 'Add to graph' })).toBeDisabled();
    type(2, 'Hospital specialty service');
    type(3, 'Depending on the type of pain');
    click('Add to graph');
    const options = within(dialog().getByRole('group', { name: 'or' }));
    expect(options.getByRole('button', { name: 'Extend from · Local pain service' })).toBeVisible();
    expect(
      options.getByRole('button', { name: 'Extend from · Hospital specialty service' }),
    ).toBeVisible();
    fireEvent.click(dialog().getByRole('button', { name: /^Inspect relationship M2/ }));
    expect(dialog().getByText(/soit une SDC de proximité/)).toBeVisible();
    click('Graph');
    fireEvent.click(dialog().getByRole('button', { name: /^Inspect relationship M1/ }));
    expect(dialog().getByText(/Pour les douleurs rebelles/)).toBeVisible();
    expect(dialog().queryByText(/soit une SDC de proximité/)).toBeNull();
  });
  it('preserves a paired observation across readings, source membership and a scoped export', async () => {
    await start();
    click('Change question');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /ImageNet/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('TPU v3');
    expect(screen.getByText(/EfficientNet-B0 processes the batch faster/)).toBeVisible();
    click('Analysis · Protocols and sources');
    expect(screen.queryByRole('button', { name: 'Compare drafts' })).toBeNull();
    expect(screen.getByRole('table', { name: 'Time per batch' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'TPU v3' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Hypergraph' }));
    expect(screen.getByRole('button', { name: 'TPU v3' })).toHaveAttribute('aria-pressed', 'true');
    click('Sources');
    expect(screen.getByRole('button', { name: /^B2/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: /^B4/ }));
    click('Relations');
    fireEvent.click(screen.getByRole('button', { name: /Inspect evidence · B4 · Li et al/ }));
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      'https://arxiv.org/pdf/2102.05610#page=8',
    );
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('tab', { name: 'Summary' }));
    click('Export · Neo4j or JSON');
    expect(
      within(screen.getByRole('dialog')).getByText(/Findings outside selection · 4/),
    ).toBeInTheDocument();
  });
  it('keeps the practitioner preview separate and preserves the edit across evidence inspection', async () => {
    await start();
    click('Change question');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Evidence · Researcher');
    click('Workspace');
    fireEvent.click(screen.getByRole('tab', { name: /^Review/ }));
    click('Compare drafts');
    click('Authorize comparison');
    fireEvent.click(screen.getByRole('button', { name: /AC9/ }));
    click('Review decision');
    click('Correct');
    click('Insert example');
    const wording = (screen.getByLabelText(/Proposed H1 wording/) as HTMLTextAreaElement).value;
    expect(wording).toMatch(/adverse events/);
    fireEvent.change(screen.getByLabelText(/Reason for decision/), {
      target: { value: 'Checked interval' },
    });
    click('Practitioner preview');
    expect(within(screen.getByRole('dialog')).getByText('Brief unchanged')).toBeVisible();
    click('Back to decision');
    await waitFor(() => expect(screen.getByRole('switch')).not.toBeChecked());
    expect(screen.getByText('Include in proposed brief')).toBeVisible();
    fireEvent.click(screen.getByRole('switch'));
    click('Practitioner preview');
    const preview = within(screen.getByRole('dialog'));
    expect(preview.getByText(wording)).toHaveAttribute('lang', 'en');
    fireEvent.click(preview.getByRole('button', { name: /Deare.*AC9/ }));
    expect(
      within(screen.getByRole('dialog')).getByRole('link', { name: /Analysis 2.13/ }),
    ).toBeVisible();
    click('Close');
    await waitFor(() => expect(preview.getByRole('tab', { name: 'Proposed brief' })).toBeVisible());
    fireEvent.click(preview.getByRole('tab', { name: 'Proposed brief' }));
    expect(preview.getByText(wording)).toBeVisible();
    expect(
      preview.getByText(/France’s HAS finds insufficient evidence to recommend acupuncture/),
    ).toBeVisible();
    click('Back to decision');
    await waitFor(() => expect(screen.getByRole('switch')).toBeChecked());
    expect(screen.getByLabelText(/Reason for decision/)).toHaveValue('Checked interval');
    expect(screen.getByRole('button', { name: 'Record decision' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'I checked the passage' }));
    click('Record decision');
    click('Practitioner preview');
    expect(within(screen.getByRole('dialog')).getByText(/H1\.1 · Unpublished/)).toBeVisible();
    click('Return to graph');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Review decision' })).toBeVisible(),
    );
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Return to question');
    click('Card · Practitioner');
    expect(
      screen.getByText(/France’s HAS finds insufficient evidence to recommend acupuncture/),
    ).toBeVisible();
    expect(screen.queryByText(wording)).toBeNull();
    click('Evidence · Researcher');
    fireEvent.click(screen.getByRole('tab', { name: 'Summary' }));
    click('Export · Neo4j or JSON');
    const sheet = within(screen.getByRole('dialog'));
    fireEvent.click(sheet.getByRole('tab', { name: 'File' }));
    click('JSON');
    const share = () => sheet.getByRole('checkbox', { name: /Attach decision log/ });
    expect(sheet.getByText(/Log excluded from this file/)).toBeVisible();
    expect(share()).not.toBeChecked();
    fireEvent.click(share());
    expect(sheet.getByText(/AC9-1 · Text corrected/)).toBeVisible();
    expect(sheet.queryByText(wording)).toBeNull();
    expect(sheet.queryByText('Checked interval')).toBeNull();
    click('Neo4j · Cypher');
    expect(sheet.queryByText(/AC9-1/)).toBeNull();
    click('JSON');
    expect(share()).not.toBeChecked();
  });
  it('requires a separate reveal for the acupuncture question and keeps comparison out of ordinary reading', async () => {
    const snapshot = JSON.stringify(await mockWorkbench.load());
    await start();
    click('Evidence · Researcher');
    click('Workspace');
    fireEvent.click(screen.getByRole('tab', { name: /^Review/ }));
    click('Compare drafts');
    click('Authorize comparison');
    click('Return to question');
    click('Change question');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    if (
      screen.getByRole('button', { name: 'Evidence · Researcher' }).getAttribute('aria-pressed') !==
      'true'
    )
      click('Evidence · Researcher');
    fireEvent.click(screen.getByRole('tab', { name: 'Summary' }));
    fireEvent.click(screen.getByRole('button', { name: /Pain at later follow-up/ }));
    click('Isolate this outcome');
    click('Workspace');
    fireEvent.click(screen.getByRole('tab', { name: /^Review/ }));
    click('Compare drafts');
    expect(screen.getByText('Frozen human reading · H0')).toBeVisible();
    expect(screen.queryByText(/Simulated error|H1 history|Sleep quality|R17|A0|AC8/)).toBeNull();
    fireEvent.click(
      screen.getAllByRole('button', { name: /Inspect evidence · Pain intensity/ })[0],
    );
    expect(screen.queryByText('Derivation and contributions')).toBeNull();
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Authorize comparison');
    expect(screen.getByRole('tab', { name: 'Differences · 6', selected: true })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Agreements · 2' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /AC9/ }));
    expect(within(screen.getByRole('dialog')).getByText('Simulated error')).toBeVisible();
    click('Review decision');
    expect(screen.queryByRole('button', { name: 'Accept A0' })).toBeNull();
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('tab', { name: 'Omissions · 1' }));
    fireEvent.click(screen.getByRole('button', { name: /AC5/ }));
    expect(within(screen.getByRole('dialog')).getAllByText('Finding absent')).toHaveLength(3);
    click('Review decision');
    click('Add missing item');
    fireEvent.change(screen.getByLabelText(/Proposed H1 wording/), {
      target: { value: 'Uncertain sleep difference' },
    });
    fireEvent.change(screen.getByLabelText(/Reason for decision/), {
      target: { value: 'Checked analysis 2.7' },
    });
    expect(screen.getByRole('button', { name: 'Record decision' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'I checked the passage' }));
    click('Record decision');
    expect(screen.getByText(/H1.1 · AC5/)).toBeVisible();
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('tab', { name: 'Omissions · 1', selected: true })).toBeVisible();
    expect(screen.getByText('Pending · 0 of 1')).toBeVisible();
    click('Return to question');
    expect(screen.getByRole('button', { name: /Pain at later follow-up/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.queryByText(/Uncertain sleep difference|Simulated error/)).toBeNull();
    expect(JSON.stringify(await mockWorkbench.load())).toBe(snapshot);
  });
  it('traces outcome evidence and out-of-scope findings without changing the isolated branch', async () => {
    await start();
    click('Change question');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Evidence · Researcher');
    fireEvent.click(screen.getByRole('tab', { name: 'Summary' }));
    fireEvent.click(screen.getByRole('button', { name: /Pain at later follow-up/ }));
    click('Isolate this outcome');
    click('Why this conclusion?');
    const why = within(screen.getByRole('dialog'));
    expect(why.getByRole('link', { name: /Martin/ })).toHaveAttribute(
      'href',
      'https://pubmed.ncbi.nlm.nih.gov/16770975/',
    );
    expect(why.getByText(/includes zero/)).toBeVisible();
    expect(why.getByText(/excludes zero/)).toBeVisible();
    fireEvent.click(why.getByRole('tab', { name: 'Scope · 2/9' }));
    expect(why.getByText(/Other or mixed time windows · 3/)).toBeVisible();
    expect(why.getByText(/Other outcomes · 4/)).toBeVisible();
    fireEvent.click(why.getByRole('button', { name: /AC9/ }));
    const audit = within(screen.getByRole('dialog'));
    expect(audit.getByText(/3 trials and low certainty/)).toBeVisible();
    expect(audit.getByRole('link', { name: /Analysis 2.13/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=73'),
    );
    fireEvent.click(audit.getByRole('button', { name: 'Close' }));
    expect(why.getByRole('tab', { selected: true })).toHaveTextContent('Scope');
    fireEvent.click(why.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Pain at later follow-up/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });
  it('navigates from a later pain estimate to its own evidence, report coverage and scoped export', async () => {
    await start();
    click('Change question');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Evidence · Researcher');
    const summary = () => fireEvent.click(screen.getByRole('tab', { name: 'Summary' }));
    summary();
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: /Pain at later follow-up/ }));
    expect(screen.getByRole('button', { name: 'Inspect evidence · AC7' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Inspect evidence · AC8' })).toBeVisible();
    click('Inspect evidence · AC8');
    expect(within(screen.getByRole('dialog')).getByText(/Figure 3D/)).toBeVisible();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Hypergraph · AC8');
    click('Sources');
    expect(screen.getByRole('button', { name: /Martin.*AC7.*AC8/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /Vas.*AC8/ })).toBeVisible();
    expect(screen.getByText(/Sample sizes by group still need verification/)).toBeVisible();
    expect(screen.queryByText(/Assefi/)).toBeNull();
    summary();
    click('Isolate this outcome');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    click('Export · Neo4j or JSON');
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('status')).toHaveTextContent(/4.*4.*2/);
    expect(dialog.queryByText(/Araya/)).toBeNull();
    fireEvent.click(dialog.getByRole('tab', { name: 'Evidence' }));
    expect(dialog.getByText(/AC7-1/)).toBeVisible();
    expect(dialog.getByText(/AC8-1/)).toBeVisible();
    expect(dialog.queryByText(/AC9-1|Araya/)).toBeNull();
    fireEvent.click(dialog.getByRole('button', { name: 'Inspect evidence · AC8' }));
    expect(within(screen.getByRole('dialog')).getByText(/Figure 3D/)).toBeVisible();
    click('Close');
    await waitFor(() =>
      expect(dialog.getByRole('tab', { name: 'Evidence', selected: true })).toBeVisible(),
    );
    click('Prepare file');
    click('JSON');
    expect(dialog.getByRole('checkbox', { name: 'Include evidence index' })).toBeChecked();
    expect(dialog.getByText(/Only the IDs of omitted items.*AC9/)).toBeVisible();
    expect(dialog.queryByRole('checkbox', { name: /Attach decision log/ })).toBeNull();
    expect(dialog.getByRole('button', { name: 'Download JSON' })).toBeVisible();
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });
  it('distinguishes a missing passage from a negative result and follows the shared paper', async () => {
    await start();
    click('Change question');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText(/Valera-Calero|Deare and Zhang disagree/)).toBeNull();
    click('Evidence · Researcher');
    fireEvent.click(screen.getByRole('button', { name: /Zhang.*2019.*1.04/ }));
    fireEvent.click(
      screen.getByRole('button', { name: /Deare and Zhang disagree.*4 shared papers/ }),
    );
    const inspection = () => within(screen.getByRole('dialog'));
    expect(inspection().getByRole('link', { name: /Deare.*2.1/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC4105202'),
    );
    expect(inspection().getByRole('link', { name: /Zhang.*3A/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#f3-jpr-12-527'),
    );
    expect(inspection().getByText(/71 controls.*22/)).toBeVisible();
    fireEvent.click(inspection().getByText('Read both excerpts'));
    expect(inspection().getByText(/no extracted relations/)).toBeVisible();
    expect(inspection().getByText(/significantly better than sham acupuncture/)).toHaveAttribute(
      'lang',
      'en',
    );
    click('Check the passage');
    expect(
      inspection().getByRole('heading', { name: 'Missing passage in the sample' }),
    ).toBeVisible();
    expect(inspection().getByText(/does not establish a lack of effect/)).toBeVisible();
    expect(inspection().getByText(/acupuncture generally improved pain/)).toHaveAttribute(
      'lang',
      'en',
    );
    expect(inspection().getByRole('link', { name: /Abstract on PubMed/ })).toHaveAttribute(
      'href',
      'https://pubmed.ncbi.nlm.nih.gov/36011540/#abstract',
    );
    expect(inspection().getByRole('link', { name: /Section 3.5/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC9408486/#ijerph-19-09904-f002'),
    );
    click('Back to the comparison');
    expect(inspection().getByRole('button', { name: 'Check the passage' })).toHaveFocus();
    click('Find Assefi (2005) in the graph');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: /Change finding.*AC2.*Zhang/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /Assefi.*Deare.*Zhang/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    click('Filters');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Approved items only' }));
    expect(screen.queryByText('Deare and Zhang disagree')).toBeNull();
  });
  it('checks publication overlap and preserves a paper across the two graph layers', async () => {
    await start();
    click('Change question');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Card · Practitioner');
    click('Which papers appear again?');
    expect(screen.getByText('13 papers across 27 rows')).toBeVisible();
    click('Deare 2013');
    expect(screen.getByText('All 9 papers in Zhang also appear in Zheng.')).toBeVisible();
    click('Check calculation and sources');
    expect(screen.getByText('21 − 9 = 12')).toBeVisible();
    expect(screen.getByRole('link', { name: /Zheng.*Figure 3A/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC8820460'),
    );
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Evidence · Researcher');
    click('Find papers shared by reviews');
    click('All (13)');
    fireEvent.click(screen.getByRole('button', { name: /Mawla.*Zheng/ }));
    expect(screen.getByRole('link', { name: /Original paper/ })).toHaveAttribute(
      'href',
      'https://doi.org/10.1002/art.41620',
    );
    expect(screen.queryByRole('button', { name: /View in the Deare/ })).toBeNull();
    click('Back to papers');
    click('Differences (3)');
    fireEvent.click(screen.getByRole('button', { name: /Assefi.*Deare.*Zhang.*Zheng/ }));
    expect(screen.getByRole('row', { name: /Zheng.*25.*71/ })).toBeVisible();
    click('View in the Deare–Zhang graph');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'Sources' })).toHaveAttribute('aria-pressed', 'true');
    click('Relations');
    click('Sources');
    click('Find papers shared by reviews');
    expect(within(screen.getByRole('dialog')).getByText('Assefi (2005)')).toBeVisible();
    click('Previous focus');
    expect(screen.getByRole('button', { name: /Assefi.*Zheng/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });
  it('shows a report once in both sets and allows checking the two actual rows', async () => {
    await start();
    click('Change question');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Evidence · Researcher');
    click('Compare publications →');
    const report = () => screen.getByRole('button', { name: /Assefi.*Deare.*Zhang/ });
    expect(screen.getByText('4 shared reports')).toBeVisible();
    expect(screen.getByRole('button', { name: /Vas.*Zhang/ })).not.toHaveAccessibleName(/Deare/);
    fireEvent.click(report());
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('link', { name: /Original paper/ })).toHaveAttribute(
      'href',
      'https://pubmed.ncbi.nlm.nih.gov/15998750/',
    );
    expect(dialog.getByRole('row', { name: /Deare.*25.*71/ })).toBeVisible();
    expect(dialog.getByRole('row', { name: /Zhang.*21.*22/ })).toBeVisible();
    expect(dialog.getByText(/simulated acupuncture group \(CG3, Table 1\)/)).toBeVisible();
    expect(dialog.getByRole('link', { name: /Zhang.*Figure 3A/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#f3-jpr-12-527'),
    );
    fireEvent.click(dialog.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('List');
    expect(report()).toHaveAttribute('aria-current', 'true');
    click('Diagram');
    click('Relations');
    click('Sources');
    expect(report()).toBeVisible();
    click('Filters');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Approved items only' }));
    expect(screen.queryByText('4 shared reports')).toBeNull();
  });
  it('keeps Zhang selected from the passage shortcut and result row through the graph and back', async () => {
    await start();
    click('Change question');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Evidence · Researcher');
    const row = () => screen.getByRole('button', { name: /Zhang.*2019.*1.04/ });
    const results = () => fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    const selected = () => screen.getByRole('button', { name: /Change finding.*AC2.*Zhang/ });
    click('Read passage · AC2');
    expect(screen.getByRole('dialog')).toHaveAccessibleName(/AC2/);
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('tab', { name: 'Hypergraph' }));
    expect(selected()).toBeVisible();
    click('Sources');
    expect(screen.getByRole('heading', { name: /AC2 · Zhang/ })).toBeVisible();
    results();
    expect(row()).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(row());
    expect(row()).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: /Deare.*2013.*0.14/ }));
    fireEvent.click(row());
    const paper = screen.getByRole('link', { name: 'Read publication' });
    expect(paper).toHaveAttribute('target', '_blank');
    click('Read passage · AC2');
    const audit = within(screen.getByRole('dialog'));
    expect(audit.getByText('Original excerpt')).toBeVisible();
    expect(audit.getByRole('link', { name: 'Original document' })).toHaveAttribute(
      'href',
      paper.getAttribute('href'),
    );
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(row()).toHaveAttribute('aria-expanded', 'true');
    click('Hypergraph →');
    expect(selected()).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sources' })).toHaveAttribute('aria-pressed', 'true');
    results();
    expect(row()).toHaveAttribute('aria-current', 'true');
    expect(row()).toHaveAttribute('aria-expanded', 'true');
  });
  it('shares all six outcome choices across Results, Hypergraph and Summary without widening isolation', async () => {
    await start();
    click('Change question');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Evidence · Researcher');
    const picker = () => screen.getByRole('combobox', { name: /Outcome.*6/ });
    const choose = async (name: string) => {
      fireEvent.mouseDown(picker());
      expect(screen.getAllByRole('option')).toHaveLength(6);
      fireEvent.click(screen.getByRole('option', { name }));
      await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    };
    expect(picker()).toHaveTextContent('Pain intensity');
    await choose('Fatigue');
    expect(screen.queryByText('Deare and Zhang disagree')).toBeNull();
    expect(screen.getByRole('button', { name: 'Read passage · AC4' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Read passage · AC2' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Hypergraph' }));
    expect(picker()).toHaveTextContent('Fatigue');
    expect(screen.getByRole('button', { name: /Change finding.*AC4/ })).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Summary' }));
    expect(picker()).toHaveTextContent('Fatigue');
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    click('Isolate this outcome');
    await choose('Sleep quality');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Inspect evidence · AC5' })).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    expect(picker()).toHaveTextContent('Sleep quality');
  });
  it('carries the finding and its selected outcome from Relations to Sources and back', async () => {
    await start();
    click('Change question');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Evidence · Researcher');
    const tab = screen.getByRole('tab', { name: 'Hypergraph' });
    fireEvent.click(tab);
    expect(screen.getByRole('button', { name: 'Relations' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: /Change finding.*AC1/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /AC2.*Zhang/ }));
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    const outcome = () => screen.getByRole('button', { name: /Outcome.*Pain intensity/ });
    fireEvent.click(outcome());
    click('Sources');
    expect(screen.getByRole('button', { name: /Change finding.*AC2.*Zhang/ })).toBeVisible();
    expect(screen.getByText('9 reports')).toBeVisible();
    expect(screen.getByText('Outcome · Pain intensity')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Harris.*2008/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Assefi.*Deare.*Zhang/ }));
    expect(screen.getByRole('row', { name: /AC2.*Zhang/ })).toHaveAttribute('aria-current', 'true');
    fireEvent.click(screen.getByRole('button', { name: /View 2 relations/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(outcome()).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Relations · AC2/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: /Relations · AC1/ }));
    click('Sources');
    expect(screen.getByText('6 reports')).toBeVisible();
    expect(screen.getByRole('button', { name: /Assefi.*Deare.*Zhang/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: /Change finding.*AC1/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /AC3.*Araya/ }));
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(screen.queryByRole('button', { name: /Assefi/ })).toBeNull();
    expect(screen.getByText(/8 trials for pain.*9/)).toBeVisible();
  });
  it('lets a visitor choose either reading without declaring a role or altering validation', async () => {
    await start();
    const modes = within(screen.getByRole('group', { name: 'Reading mode' }));
    expect(modes.getAllByRole('button').map((b) => b.textContent)).toEqual(['Card', 'Evidence']);
    expect(modes.getByRole('button', { name: 'Card · Practitioner' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('Unreviewed draft')).toBeVisible();
    click('Evidence · Researcher');
    expect(modes.getByRole('button', { name: 'Evidence · Researcher' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Consensus' }));
    expect(screen.getByRole('button', { name: 'Export · Neo4j or JSON' })).toBeVisible();
    click('Card · Practitioner');
    expect(screen.getByText('Community care')).not.toBeVisible();
    expect(screen.queryByRole('button', { name: 'Export · Neo4j or JSON' })).toBeNull();
    click('Evidence · Researcher');
    expect(screen.getByRole('tab', { name: 'Consensus' })).toHaveAttribute('aria-selected', 'true');
  });
  it('distinguishes a complete ID from a suffix of a new source result', async () => {
    await start();
    click('Change question');
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.change(dialog.getByRole('textbox'), { target: { value: ' c1 ' } });
    expect(dialog.getByText('Which item passes the test policy?')).toBeVisible();
    expect(dialog.queryByText(/Can acupuncture/)).toBeNull();
    fireEvent.change(dialog.getByRole('textbox'), { target: { value: 'ac1' } });
    expect(dialog.getByText(/Can acupuncture/)).toBeVisible();
    expect(dialog.queryByText('Which item passes the test policy?')).toBeNull();
  });
  it('starts with the issuing country and distinguishes research comparisons from guidance', async () => {
    await start();
    fireEvent.click(screen.getByRole('button', { name: /France.*Haute Autorité/ }));
    expect(screen.getByText(/applies to the French healthcare system/)).toBeVisible();
    expect(screen.getByText(/French original/)).toBeVisible();
    click('Change question');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Hayden' } });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Hayden/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText(/contains no national guidance/)).toBeVisible();
    expect(screen.getByText(/12 points lower/)).toBeVisible();
    click('Scientific analysis');
    expect(screen.getByText('Interval includes zero')).toBeVisible();
    expect(screen.getByText('Interval excludes zero')).toBeVisible();
    expect(screen.queryByRole('tab', { name: 'Pathway' })).toBeNull();
    click('Inspect evidence · LB2');
    expect(within(screen.getByRole('dialog')).getByRole('link')).toHaveAttribute(
      'href',
      expect.stringContaining('PMC8477273'),
    );
  });
  it('answers the clinical question before offering the review methods and keeps checks separate from approval', async () => {
    await start();
    click('Change question');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'R106' } });
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      screen.getByRole('link', { name: /France.*Haute Autorité.*2025.*R.106/ }),
    ).toHaveAttribute('href', expect.stringContaining('#page=30'));
    expect(screen.getByText(/insufficient evidence to recommend/)).toBeVisible();
    expect(screen.getByRole('link', { name: /Professional agreement.*p. 5/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=5'),
    );
    expect(screen.getByText(/EULAR gave a weak recommendation/)).toBeVisible();
    expect(screen.getByRole('link', { name: /EULAR.*2017/ })).toHaveAttribute(
      'href',
      expect.stringContaining('209724'),
    );
    expect(screen.getByText(/Pain relief remains uncertain/)).toBeVisible();
    expect(screen.queryByText(/Deare/)).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
    click('Scientific analysis');
    expect(screen.getByText('Why do the results differ?')).toBeVisible();
    expect(screen.getByText(/Deluze/)).toBeVisible();
    expect(screen.queryByText(/Check card wording/)).toBeNull();
    click('Workspace');
    fireEvent.click(screen.getByRole('tab', { name: /^Review/ }));
    fireEvent.click(screen.getByText(/Check card wording/));
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box);
    click('Evidence · Researcher');
    fireEvent.click(screen.getByRole('tab', { name: 'Hypergraph' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    click('Workspace');
    expect(screen.getByText(/Check card wording.*3\/3/)).toBeVisible();
    click('Evidence · Researcher');
    click('Card · Practitioner');
    expect(screen.getByText(/Summary not validated by HyphaGraph/)).toBeVisible();
    expect(screen.getByText(/Pain relief remains uncertain/)).toBeVisible();
    click('Evidence · Researcher');
    click('Workspace');
    expect(screen.getByText(/Check card wording.*3\/3/)).toBeVisible();
    click('Evidence · Researcher');
    click('Filters');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Approved items only' }));
    expect(screen.getByText('No eligible evidence')).toBeInTheDocument();
    expect(screen.queryByText(/Check card wording/)).toBeNull();
    fireEvent.keyDown(screen.getByRole('checkbox', { name: 'Approved items only' }), {
      key: 'Escape',
    });
    await waitFor(() =>
      expect(screen.queryByRole('checkbox', { name: 'Approved items only' })).toBeNull(),
    );
    click('Card · Practitioner');
    expect(screen.getByText(/Pain relief remains uncertain/)).toBeVisible();
    click('Evidence · Researcher');
    expect(screen.getByText('No eligible evidence')).toBeVisible();
  });
  it('traces the benefit to the same review, retains conflicting study counts and links primary trials', async () => {
    await start();
    click('Change question');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText(/1.13 cm lower/)).toBeVisible();
    expect(screen.getByRole('link', { name: /Zhang.*Adverse/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC6365227'),
    );
    click('Araya-Quintanilla et al. (2024)');
    const audit = within(screen.getByRole('dialog'));
    expect(audit.getByText(/8 trials for pain.*9/)).toBeVisible();
    expect(audit.getByRole('link', { name: /Table 3/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=12'),
    );
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Evidence · Researcher');
    fireEvent.click(screen.getByRole('button', { name: /Araya-Quintanilla.*2024.*1.13/ }));
    expect(screen.getByText(/8 trials for pain.*9/)).toBeVisible();
    fireEvent.click(screen.getByText(/Two trials in the Zhang/));
    for (const [author, id] of [
      ['Assefi', '15998750'],
      ['Vas', '26879181'],
    ]) {
      expect(screen.getByRole('link', { name: new RegExp(author) })).toHaveAttribute(
        'href',
        expect.stringContaining(id),
      );
    }
  });
  it('opens the related exercise brief and distinguishes the national scope from the trial outcome', async () => {
    await start();
    click('Change question');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('What about physical activity?');
    expect(screen.getByText(/physical activity as first-line/)).toBeVisible();
    expect(screen.getByRole('link', { name: /France.*R.30/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=16'),
    );
    expect(screen.getByText(/11 points lower/)).toBeVisible();
    fireEvent.click(screen.getByText(/When is an adapted programme/));
    expect(screen.getByText(/assesses the person before prescribing/)).toBeVisible();
    expect(screen.getByRole('link', { name: /HAS.*R.33/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=17'),
    );
    expect(screen.getByRole('link', { name: /Bidonde/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC6481524'),
    );
    click('Previous focus');
    expect(screen.getByText(/Pain relief remains uncertain/)).toBeVisible();
  });
  it('announces pending, error and empty states separately', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('test'))
      .mockResolvedValueOnce({ questions: [] });
    render(<WorkbenchView provider={{ load }} />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByText('No questions in this corpus')).toBeInTheDocument();
  });
  it('leads with the recommendation or the reasoning, keeping care levels available on demand', async () => {
    await start();
    for (const mode of ['Practitioner', 'Researcher']) {
      click(mode === 'Practitioner' ? 'Card · Practitioner' : 'Evidence · Researcher');
      const panel = within(screen.getByRole(mode === 'Practitioner' ? 'region' : 'tabpanel'));
      const assessment = panel.getByText(/usually performs the initial assessment/);
      const conclusion =
        mode === 'Practitioner'
          ? panel.getByText(/^According to HAS, if chronic pain/)
          : panel.getByText(/^The doctor may seek specialist advice/);
      expect(conclusion).toBeVisible();
      expect(
        conclusion.compareDocumentPosition(assessment) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      if (mode === 'Practitioner') {
        expect(
          panel.getByText(/persists despite appropriate treatment in the community/),
        ).toBeVisible();
        expect(panel.queryByText(/Pour les douleurs rebelles/)).toBeNull();
        expect(panel.getByText(/Internal ID R17/)).toBeVisible();
        expect(panel.getByRole('link', { name: /Referral pathway.*p. 8/ })).toHaveAttribute(
          'href',
          expect.stringContaining('#page=8'),
        );
      } else {
        expect(panel.getAllByRole('term').map((el) => el.textContent)).toEqual([
          'If',
          'AND',
          'Then',
        ]);
        const quotation = panel.getByText(/Pour les douleurs rebelles/);
        expect(quotation).toBeVisible();
        expect(quotation).toHaveAttribute('lang', 'fr');
        expect(quotation).toHaveAttribute('cite', expect.stringContaining('#page=6'));
        expect(
          conclusion.compareDocumentPosition(quotation) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      }
      const first = panel.getByText('Community care');
      expect(first).not.toBeVisible();
      click('The three levels of care');
      const next = panel.getByText('Specialist support');
      const option = panel.getByText('Local chronic pain service');
      expect(first).toBeVisible();
      expect(next).toBeVisible();
      expect(first.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(next.compareDocumentPosition(option) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(panel.getByText(/continues follow-up at every level/)).toBeVisible();
      expect(panel.getByText(/neither a minimum number/)).toBeVisible();
      expect(panel.getByRole('link', { name: /Organization of care/ })).toHaveAttribute(
        'href',
        expect.stringContaining('#page=2'),
      );
      expect(panel.getByRole('link', { name: /Hospital service role/ })).toHaveAttribute(
        'href',
        expect.stringContaining('#page=7'),
      );
      click('The three levels of care');
    }
    expect(screen.getByText('Community care')).not.toBeVisible();
    expect(screen.getByText('Local chronic pain service')).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Hypergraph' }));
    click('The three levels of care');
    expect(screen.getByText('Community care')).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Consensus' }));
    expect(screen.getByText('Community care')).toBeVisible();
    click('Card · Practitioner');
    expect(screen.getByText('Community care')).not.toBeVisible();
  });
  it('reopens the saved publication comparison after returning to the referral question', async () => {
    const corpus = await mockWorkbench.load();
    const key = 'hyphagraph.simulated.' + corpus.snapshot;
    localStorage.removeItem(key);
    const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const report = () => screen.getByRole('button', { name: /Assefi.*Deare.*Zhang/ });
    try {
      await start();
      click('Change question');
      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: /Can acupuncture/ }),
      );
      await closed();
      click('Evidence · Researcher');
      click('Compare publications →');
      fireEvent.click(report());
      click('Close');
      await closed();
      click('List');
      click('Saved graphs');
      fireEvent.change(screen.getByLabelText('Graph name'), { target: { value: 'Shared papers' } });
      click('Save graph');
      const mixed = JSON.stringify([null, ...JSON.parse(localStorage.getItem(key)!)]);
      localStorage.setItem(key, mixed);
      cleanup();
      await start();
      click('Evidence · Researcher');
      click('Saved graphs');
      expect(screen.getByText(/Some saved graphs could not be restored/)).toBeVisible();
      expect(screen.getByRole('button', { name: 'Save graph' })).toBeDisabled();
      expect(screen.getByLabelText('Graph name')).toBeDisabled();
      click('Reopen · Shared papers');
      expect(localStorage.getItem(key)).toBe(mixed);
      await closed();
      expect(screen.getByText('4 shared reports')).toBeVisible();
      expect(report()).toHaveAttribute('aria-current', 'true');
      expect(screen.getByRole('button', { name: 'Diagram' })).toBeVisible();
    } finally {
      localStorage.removeItem(key);
    }
  });
  it('reopens a saved view without broadening the active filter and reuses a saved filter explicitly', async () => {
    const corpus = await mockWorkbench.load();
    const key = 'hyphagraph.simulated.' + corpus.snapshot;
    localStorage.removeItem(key);
    try {
      await start();
      click('Evidence · Researcher');
      fireEvent.click(screen.getByRole('tab', { name: 'Hypergraph' }));
      click('List');
      click('Saved graphs');
      fireEvent.change(screen.getByLabelText('Graph name'), { target: { value: 'Referral' } });
      click('Save graph');
      const dismiss = async () => {
        fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      };
      await dismiss();
      click('Diagram');
      click('Filters');
      fireEvent.click(screen.getByRole('checkbox', { name: 'Approved items only' }));
      await dismiss();
      click('Saved graphs');
      click('Reopen · Referral');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.getByText('No eligible evidence')).toBeVisible();
      click('Saved graphs');
      click('Apply filter here · All evidence');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      click('Saved graphs');
      click('Reopen · Referral');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.getByRole('button', { name: 'Diagram' })).toBeVisible();
    } finally {
      localStorage.removeItem(key);
    }
  });
  it('keeps the option shared while the visible contours change focus', async () => {
    await start();
    click('Evidence · Researcher');
    fireEvent.click(screen.getByRole('tab', { name: 'Hypergraph' }));
    const shared = screen.getByRole('button', { name: /Hospital specialty service · R17 · R18/ });
    expect(
      screen.getByRole('button', { name: /Local chronic pain service · R17 · R19/ }),
    ).toBeVisible();
    click('Select relation · R18');
    fireEvent.click(shared);
    expect(shared).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Select relation · R18' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      screen.getByText('The liaison letter belongs to the hospital specialty service.'),
    ).toBeVisible();
    click('Collapse · R18');
    expect(screen.queryByRole('button', { name: 'Select relation · R18' })).toBeNull();
    expect(screen.getByRole('button', { name: /Hospital specialty service · R17$/ })).toBeVisible();
    click('Select relation · R19');
    click('Inspect evidence');
    expect(
      within(screen.getByRole('dialog')).getByText(/formulaire de demande pour un avis/),
    ).toBeVisible();
  });
  it('links the reasoning and the audit to the same original passage', async () => {
    await start();
    click('Evidence · Researcher');
    const quote = screen.getByText(/Pour les douleurs rebelles/);
    click('Inspect evidence · R17');
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('link')).toHaveAttribute('href', quote.getAttribute('cite'));
    expect(dialog.getByText(/Pour les douleurs rebelles/)).toBeVisible();
  });
  it('opens the exact branch and source in two actions', async () => {
    await start();
    click('Inspect evidence · R18');
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('link')).toHaveAttribute('href', expect.stringContaining('#page=6'));
    expect(dialog.getByText('“lettre de liaison”')).toBeVisible();
    expect(dialog.getByText('Recommendation grade')).toBeVisible();
  });
  it('blocks the injected confirmation and records the reviewed rejection', async () => {
    await start();
    click('Evidence · Researcher');
    click('Workspace');
    fireEvent.click(screen.getByRole('tab', { name: /^Review/ }));
    click('Compare drafts');
    click('Authorize comparison');
    click('Inspect · F6');
    expect(screen.getByText(/Confirms the diagnosis \(injected error\)/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Accept A0' })).toBeNull();
    click('Reject A0');
    fireEvent.change(screen.getByLabelText(/Reason for decision/), {
      target: { value: 'Screening cannot establish a diagnosis' },
    });
    expect(screen.getByRole('button', { name: 'Record decision' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'I checked the passage' }));
    click('Record decision');
    expect(screen.getByText(/H1.1 · F6 · Reject A0/)).toBeVisible();
  });
  it('keeps H0 blind, checks approval prerequisites and appends undo without modifying the inputs', async () => {
    const snapshot = JSON.stringify(await mockWorkbench.load());
    await start();
    click('Evidence · Researcher');
    click('Workspace');
    fireEvent.click(screen.getByRole('tab', { name: /^Review/ }));
    click('Compare drafts');
    expect(screen.queryByText(/injected error/)).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Inspect evidence' })[0]);
    expect(screen.queryByText('Derivation and contributions')).toBeNull();
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Authorize comparison');
    expect(screen.getByText(/Shared omission/)).toBeVisible();
    expect(screen.getByText('Source coverage')).toBeVisible();
    const coverage = screen.getByRole('button', { name: 'Inspect · F7' });
    expect(coverage.closest('table')).toBeNull();
    expect(coverage).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(coverage);
    expect(screen.getByText(/R identifies an absent item in both drafts/)).toBeVisible();
    fireEvent.click(coverage);
    expect(coverage).toHaveAttribute('aria-expanded', 'false');
    click('Inspect · R17');
    click('Accept A0');
    expect(screen.getByRole('button', { name: 'Record decision' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'I checked the passage' }));
    fireEvent.change(screen.getByLabelText(/Reason for decision/), {
      target: { value: 'Confirmed second branch' },
    });
    click('Record decision');
    expect(screen.getByText(/H1.1 · R17/)).toBeVisible();
    click('Undo');
    fireEvent.change(screen.getByLabelText(/Reason for decision/), {
      target: { value: 'Recheck source' },
    });
    click('Record decision');
    expect(screen.getByText(/H1.2 · R17/)).toBeVisible();
    expect(JSON.stringify(await mockWorkbench.load())).toBe(snapshot);
  });
});
