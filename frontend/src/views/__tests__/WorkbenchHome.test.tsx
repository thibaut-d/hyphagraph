import type {} from '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppThemeProvider } from '../../theme';
import { WorkbenchHomeView } from '../WorkbenchView';
import { journeyButton, journeyOptions } from './workbenchJourney';

vi.unmock('react-i18next');
afterEach(cleanup);

async function start() {
  render(
    <MemoryRouter>
      <AppThemeProvider>
        <WorkbenchHomeView />
      </AppThemeProvider>
    </MemoryRouter>,
  );
  return screen.findByRole('textbox', { name: 'Term, question, source or ID' });
}

async function click(name: string | RegExp) {
  fireEvent.click(await waitFor(() => journeyButton(name)));
}

describe('Workbench home journeys', journeyOptions, () => {
  it('keeps a paired transcription private until submission and routes a correction from Home', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'ImageNet' } });
    await click('View results');
    await click('TPU v3');
    await click('Home');
    await click('Compare protocols');
    expect(screen.getByRole('button', { name: 'TPU v3' })).toHaveAttribute('aria-pressed', 'true');
    await click('Home');
    await click('Contribute');
    const entry = () => screen.getByRole('textbox', { name: /EfficientNet/ });
    const lane = (name: RegExp) => fireEvent.click(screen.getByRole('tab', { name }));
    expect(entry()).toHaveValue('13.4');
    fireEvent.change(entry(), { target: { value: '31.4' } });
    lane(/^Review/);
    expect(screen.getByText(/No submission for this protocol/)).toBeVisible();
    expect(screen.queryByDisplayValue('31.4')).toBeNull();
    lane(/^Contribute/);
    await click('Submit for review');
    await click('Home');
    await click(/B2 · Review transcription/);
    expect(screen.getByText('31.4')).toBeVisible();
    expect(screen.getByText('13.4')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Confirm transcription' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Request a correction' })).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Correction requested' }), {
      target: { value: 'Check the TPU row' },
    });
    await click('Request a correction');
    await click('Home');
    await click(/B2 · Resume transcription/);
    expect(entry()).toHaveValue('31.4');
    fireEvent.change(entry(), { target: { value: '13.4' } });
    await click('Submit for review');
    lane(/^Review/);
    await click('Confirm transcription');
    expect(screen.getByText('History · 4')).toBeVisible();
    await click('Home');
    expect(screen.queryByRole('button', { name: /B2 · Review transcription/ })).toBeNull();
    await click('View results');
    expect(screen.getByText('13.4 ms')).toBeVisible();
    await click('Analysis · Protocols and sources');
    await click('Filters');
    const filter = screen.getByRole('checkbox', { name: 'Approved items only' });
    fireEvent.click(filter);
    expect(screen.getByText('No eligible evidence')).toBeInTheDocument();
    fireEvent.keyDown(filter, { key: 'Escape' });
    await waitFor(() => expect(filter).not.toBeInTheDocument());
    await click('Workspace');
    expect(screen.getByText('History · 4')).toBeVisible();
    await click('Analysis · Protocols and sources');
    expect(screen.getByText('No eligible evidence')).toBeVisible();
  });

  it('previews three questions before shortcuts and searches the entire catalogue', async () => {
    const field = await start();
    const list = within(screen.getByRole('region', { name: 'Questions' }));
    const first = list.getByRole('button', { name: /Can acupuncture/ });
    const shortcut = screen.getByRole('button', { name: 'Compare conditions' });
    expect(first.compareDocumentPosition(shortcut) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(list.getByText('No validated card')).toBeVisible();
    expect(list.getAllByRole('button')).toHaveLength(4);
    expect(list.queryByText(/Which model for batch/)).toBeNull();
    await click('Conditions, symptoms and treatments');
    expect(
      screen.getByRole('region', { name: 'Conditions, symptoms and treatments' }),
    ).toHaveFocus();
    await click('All 8 questions');
    expect(list.getAllByRole('heading', { level: 3 }).map((node) => node.textContent)).toEqual([
      'Health',
      'Artificial intelligence',
      'Fictional examples',
    ]);
    expect(list.getAllByRole('button')).toHaveLength(10);
    const dossier = list.getByRole('button', { name: 'Fibromyalgia dossier' });
    dossier.focus();
    fireEvent.click(dossier);
    const topic = within(screen.getByRole('dialog'));
    expect(
      topic.getByRole('button', { name: 'Explore pain mechanisms' }),
    ).toHaveAccessibleDescription(/Skin biopsy, small fibres/);
    await click('Back to search');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(list.getByRole('button', { name: 'Fibromyalgia dossier' })).toHaveFocus();
    expect(list.getByText(/Which model for batch/)).toBeVisible();
    expect(list.getByRole('button', { name: 'Show fewer' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await click('Show fewer');
    fireEvent.change(field, { target: { value: 'ImageNet' } });
    expect(screen.getByRole('heading', { name: /Which model for batch/ })).toBeVisible();
    await click('Clear search');
    await click(/Can acupuncture/);
    expect(screen.getByRole('button', { name: 'Contribute' })).toHaveAccessibleDescription(
      'Build or update the graph',
    );
    expect(screen.getByRole('button', { name: 'Review' })).toHaveAccessibleDescription(
      'Check the graph or the card wording',
    );
    await click('Contribute');
    const actions = within(screen.getByRole('tabpanel')).getAllByRole('button');
    expect(actions[0]).toHaveAccessibleName('Document this question');
    expect(actions.some((item) => item.getAttribute('aria-label')?.includes('Jin et al.'))).toBe(
      true,
    );
    await click('Home');
    await click('Review');
    expect(within(screen.getByRole('tabpanel')).getAllByRole('button')[0]).toHaveAccessibleName(
      /Check card wording.*0\/3/,
    );
    expect(screen.queryByText(/AC2|AC9/)).toBeNull();
  });
  it('keeps FIRST thresholds distinct from diagnosis and links the table, basis and next step', async () => {
    await start();
    await click(/What can the FIRST/);
    await click('Read the card');
    expect(await screen.findByText(/According to HAS, FIRST.*does not confirm/)).toBeVisible();
    expect(screen.getByText(/At least 5 of 6 criteria/)).toBeVisible();
    expect(screen.getByText(/Fewer than 5 of 6 criteria.*less likely/)).toBeVisible();
    expect(screen.getByText(/may explain the symptoms or coexist/)).toBeVisible();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByRole('link', { name: /R.6 and Table 1/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=9'),
    );
    expect(screen.getByRole('link', { name: /Professional agreement.*p. 5/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=5'),
    );
    await click('View source · p. 9');
    expect(within(await screen.findByRole('dialog')).getByRole('link')).toHaveAttribute(
      'href',
      expect.stringContaining('#page=9'),
    );
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await click('View source · p. 7');
    expect(within(await screen.findByRole('dialog')).getByRole('link')).toHaveAttribute(
      'href',
      expect.stringContaining('#page=7'),
    );
  });
  it('finds the biopsy limitation in place and keeps estimates behind a disclosure', async () => {
    const input = await start();
    fireEvent.change(input, { target: { value: 'biopsy fibromyalgia' } });
    expect(screen.queryByRole('dialog')).toBeNull();
    const cites = screen.getAllByRole('link');
    expect(cites).toHaveLength(2);
    expect(cites[0]).toHaveAccessibleName(/Report · AANEM · USA · 2026/);
    expect(cites[0]).toHaveAttribute('href', 'https://pubmed.ncbi.nlm.nih.gov/41670166/');
    expect(cites[1]).toHaveAccessibleName(/Review · Sommer/);
    expect(screen.getByText(/According to the AANEM/)).toBeVisible();
    expect(screen.getByText(/Sommer and Üçeyler caution against equating/)).toBeVisible();
    expect(screen.getByRole('link', { name: /Sommer/ })).toHaveAttribute(
      'href',
      'https://pubmed.ncbi.nlm.nih.gov/39726855/',
    );
    expect(screen.queryByRole('link', { name: /Galosi/ })).toBeNull();
    await click('View evidence');
    expect(screen.getByText(/11 studies, 591 people/)).toBeVisible();
    expect(screen.getByText(/Among 46 people/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Collapse' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await click('Collapse');
    expect(screen.queryByRole('link', { name: /Bay-Smidt/ })).toBeNull();
    await click('Compare both conditions');
    const comparison = within(screen.getByRole('dialog'));
    expect(
      comparison.getByRole('button', { name: 'Open article · Small fibre neuropathy' }),
    ).toBeVisible();
    expect(comparison.queryByRole('button', { name: /Sjögren/ })).toBeNull();
    await click('Back to search');
    expect(input).toHaveValue('biopsy fibromyalgia');
    fireEvent.change(input, { target: { value: 'salivary biopsy' } });
    expect(screen.queryByText(/Sommer and Üçeyler caution against equating/)).toBeNull();
  });
  it('explores pain concepts through the dossier and returns to the selected comparison', async () => {
    await start();
    await click('Compare conditions');
    const modal = () => within(screen.getByRole('dialog'));
    const tests = () => modal().getByRole('tab', { name: 'Tests' });
    fireEvent.click(tests());
    expect(modal().queryByRole('button', { name: 'Explore pain mechanisms' })).toBeNull();
    expect(modal().getByRole('link', { name: /Sommer/ })).toBeVisible();
    expect(modal().getByText(/Sommer and Üçeyler caution against equating/)).toBeVisible();
    expect(modal().queryByRole('link', { name: /Bay-Smidt/ })).toBeNull();
    await click('Open article · Fibromyalgia');
    await click('Explore pain mechanisms');
    await click(/Nociplastic pain/);
    expect(modal().getByRole('link', { name: /IASP/ })).toHaveAttribute(
      'href',
      'https://www.iasp-pain.org/resources/terminology/',
    );
    await click('Central sensitisation');
    await click('How might sensitisation and small fibres be related?');
    expect(modal().getByText(/81 people/)).toBeVisible();
    expect(modal().getByRole('link', { name: /Vecchio/ })).toHaveAttribute(
      'href',
      'https://pubmed.ncbi.nlm.nih.gov/32478943/',
    );
    await click('Back to map');
    await click(/Reduced small fibre density/);
    expect(modal().getByText(/11 studies, 591 people/)).toBeVisible();
    expect(modal().getByText(/Among 46 people/)).toBeVisible();
    await click('Back to map');
    await click('Back to dossier');
    await click('Back to comparison');
    expect(tests()).toHaveAttribute('aria-selected', 'true');
    await click('Choose');
    fireEvent.click(modal().getByRole('checkbox', { name: 'Fibromyalgia' }));
    await click('Compare 2 conditions');
    expect(modal().queryByRole('link', { name: /Sommer/ })).toBeNull();
  });
  it('contrasts conditions, preserves the axis after reading a dossier and restricts pair evidence', async () => {
    await start();
    await click('Compare conditions');
    const modal = () => within(screen.getByRole('dialog'));
    const tab = (name: string) => modal().getByRole('tab', { name });
    await click('Compare counts');
    expect(modal().getByText('45 of 53')).toBeVisible();
    expect(modal().getByRole('link', { name: /Tables 2 and 4/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC10811691'),
    );
    await click('Back to patterns');
    fireEvent.click(tab('Tests'));
    await click('Open article · Sjögren’s disease');
    await click('Back to comparison');
    expect(tab('Tests')).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(tab('Overlap'));
    expect(modal().getByText('All three together?')).toBeVisible();
    const pair = modal().getByRole('region', { name: 'Fibromyalgia + Small fibre neuropathy' });
    expect(within(pair).getByText(/Sommer and Üçeyler caution against equating/)).toBeVisible();
    expect(within(pair).queryByRole('link', { name: /Bay-Smidt/ })).toBeNull();
    fireEvent.click(within(pair).getByRole('button', { name: 'View evidence' }));
    expect(within(pair).getByRole('link', { name: /Bay-Smidt/ })).toHaveAttribute(
      'href',
      'https://pubmed.ncbi.nlm.nih.gov/40913368/',
    );
    await click('Choose');
    fireEvent.click(modal().getByRole('checkbox', { name: 'Fibromyalgia' }));
    fireEvent.click(modal().getByRole('checkbox', { name: 'Small fibre neuropathy' }));
    expect(modal().getByRole('button', { name: 'Choose at least two conditions' })).toBeDisabled();
    fireEvent.click(modal().getByRole('checkbox', { name: 'Small fibre neuropathy' }));
    await click('Compare 2 conditions');
    expect(tab('Overlap')).toHaveAttribute('aria-selected', 'true');
    expect(modal().queryByText('All three together?')).toBeNull();
    expect(modal().getByText(/In Birnbaum’s study, some participants/)).toBeVisible();
    await click('View studies');
    expect(modal().getByText(/10 of 23/)).toBeVisible();
    expect(modal().getByText(/timing in a selected group/)).toBeVisible();
    fireEvent.click(tab('Patterns'));
    expect(modal().queryByText('Compare counts')).toBeNull();
    await click('Back to search');
  });
  it('explores observation branches, inspects a source and preserves graph focus and folds across views', async () => {
    const input = await start();
    fireEvent.change(input, {
      target: { value: 'Fibromyalgia + burning feet, fatigue, dry eyes' },
    });
    await click('Compare 4 terms');
    const graph = () => screen.getByRole('tab', { name: 'Graph' });
    fireEvent.click(graph());
    expect(screen.getByRole('note')).toHaveTextContent('Burning in the hands or feet');
    await click('Sjögren’s disease');
    expect(screen.getByText('40 people with Sjögren’s and small fibre neuropathy')).toBeVisible();
    await click(/Priori · 2010 35 women/);
    expect(screen.queryByRole('button', { name: /30 of 35/ })).not.toBeInTheDocument();
    await click('Compare these conditions');
    expect(screen.getByText('What sets them apart?')).toBeVisible();
    await click('Back to graph');
    expect(graph()).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('button', { name: /30 of 35/ })).not.toBeInTheDocument();
    await click(/36 of 40 · Sène/);
    expect(screen.getByRole('link', { name: /Results and Table 3/ })).toHaveAttribute(
      'href',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC4553978/',
    );
    await click('View in table');
    expect(screen.getByRole('button', { name: 'Sène · 2013' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(graph());
    await click('Open article · Sjögren’s disease');
    await click('Back to search');
    expect(graph()).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: /Priori · 2010 35 women/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await click(/Priori · 2010 35 women/);
    await click(/7 of 35 · Priori/);
    await click('Back to graph');
    await click('Small fibre neuropathy');
    expect(screen.getByRole('button', { name: /45 of 53/ })).toBeVisible();
    await click('Edit');
    await click('Clear all');
    for (const name of ['Small fibre neuropathy', 'Sjögren’s disease'])
      fireEvent.click(screen.getByRole('checkbox', { name }));
    await click('Compare 2 terms');
    fireEvent.click(graph());
    expect(screen.getByText(/No observation to plot/)).toBeVisible();
    await click('View in table');
    expect(screen.getByRole('button', { name: 'Sène · 2013' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
  it('compares concepts, changes publication and returns from a linked dossier with the selection intact', async () => {
    const input = await start();
    fireEvent.change(input, {
      target: { value: 'Fibromyalgia + burning feet, fatigue, dry eyes' },
    });
    await click('Compare 4 terms');
    const dialog = () => within(screen.getByRole('dialog'));
    const button = (name: string) => dialog().getByRole('button', { name });
    const tab = (name: string) => dialog().getByRole('tab', { name });
    expect(dialog().getByText(/No excerpt covers all 4/)).toBeVisible();
    expect(button('Jänsch · 2024')).toHaveAttribute('aria-pressed', 'true');
    await click('Lin · 2024');
    expect(dialog().getByRole('link', { name: /Table 2/ })).toHaveAttribute(
      'href',
      'https://www.mdpi.com/2075-1729/14/8/1043',
    );
    fireEvent.click(tab('Across studies'));
    await click('Open article · Sjögren’s disease');
    expect(dialog().getByRole('heading', { name: 'Sjögren’s disease' })).toBeVisible();
    await click('Back to search');
    expect(tab('Across studies')).toHaveAttribute('aria-selected', 'true');
    await click('Edit');
    for (const name of ['Burning in the hands or feet', 'Fatigue'])
      fireEvent.click(dialog().getByRole('checkbox', { name }));
    await click('Compare 2 terms');
    expect(dialog().getByText('One excerpt covers both terms.')).toBeVisible();
    expect(button('Lin · 2024')).toHaveAttribute('aria-pressed', 'true');
    await click('Back to search');
    expect(input).toHaveValue('Fibromyalgia + burning feet, fatigue, dry eyes');
  });
  it('opens the four dossier shortcuts, retaining the query and the relationship group', async () => {
    const input = await start();
    const modal = () => within(screen.getByRole('dialog'));
    const title = (name: string) => expect(modal().getByRole('heading', { name })).toBeVisible();
    await click('Condition · Adult fibromyalgia');
    title('Adult fibromyalgia');
    await click('Back to search');
    await click('Symptom · Burning in the hands or feet');
    title('Burning in the hands or feet');
    expect(modal().getByRole('link', { name: /Jänsch/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC10811691'),
    );
    fireEvent.click(modal().getByRole('tab', { name: 'Investigations' }));
    expect(modal().queryByRole('link', { name: /Jänsch/ })).toBeNull();
    await click('Carpal tunnel syndrome');
    title('Carpal tunnel syndrome');
    expect(modal().queryByText('Symptom')).toBeNull();
    await click('Burning in the hands or feet');
    await click('Back to search');
    await click('Treatment · Intravenous immunoglobulin');
    title('IV immunoglobulin');
    expect(modal().getByRole('link', { name: /Geerts/ })).toBeVisible();
    await click('Study populations · Small fibre neuropathy');
    expect(modal().getByRole('button', { name: 'Treatments' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await click('Back to search');
    fireEvent.change(input, { target: { value: 'associated conditions SFN' } });
    await click(/^Question · Which conditions/);
    const group = () => modal().getByRole('button', { name: 'Associations' });
    expect(group()).toHaveAttribute('aria-pressed', 'true');
    await click('Sjögren’s disease');
    await click('Small fibre neuropathy');
    expect(group()).toHaveAttribute('aria-pressed', 'true');
    await click('Back to search');
    expect(input).toHaveValue('associated conditions SFN');
    expect(screen.queryByText('No results in this demo')).toBeNull();
  });
  it('handles a coeliac report from the article through both queues and back into the dossier', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    await click('When to revisit the diagnosis');
    await click('Small fibre neuropathy');
    await click('Gaps in this article');
    await click('Report coeliac disease');
    expect(screen.queryByRole('button', { name: 'Report coeliac disease' })).toBeNull();
    await click('View contributor queue');
    await click(/^Find publications · /);
    const dialog = () => within(screen.getByRole('dialog'));
    const button = (name: string) => dialog().getByRole('button', { name });
    const check = (name: RegExp) => fireEvent.click(dialog().getByRole('checkbox', { name }));
    expect(button('Prepare link')).toBeDisabled();
    expect(dialog().getAllByRole('checkbox')).toHaveLength(2);
    check(/Cross-sectional study/);
    check(/Case series/);
    await click('Prepare link');
    await click('Submit for review');
    await click(/^Review link · /);
    expect(button('Approve link')).toBeDisabled();
    await click('Request a sample size check');
    await click(/^Resume search · /);
    expect(dialog().getByRole('checkbox', { name: 'Case series' })).toBeChecked();
    await click('Prepare link');
    expect(button('Resubmit checked link')).toBeDisabled();
    check(/I rechecked/);
    await click('Resubmit checked link');
    await click(/^Review link · /);
    check(/I checked/);
    expect(button('Approve link')).toBeDisabled();
    check(/without inferring/);
    await click('Approve link');
    expect(dialog().getByText(/Link approved · Article unchanged/)).toBeVisible();
    await click('Update demo article');
    expect(dialog().getByRole('heading', { name: 'Coeliac disease' })).toBeVisible();
    expect(dialog().getByRole('link', { name: /Lang/ })).toHaveAttribute(
      'href',
      expect.stringContaining('1858125'),
    );
    expect(dialog().getByRole('link', { name: /Brannagan/ })).toHaveAttribute(
      'href',
      expect.stringContaining('16216941'),
    );
    expect(dialog().queryByRole('link', { name: /Thawani/ })).toBeNull();
    await click('Small fibre neuropathy');
    expect(button('Diagnosis and other causes')).toBeVisible();
    expect(button('Associations')).toHaveAttribute('aria-pressed', 'true');
    await click('Causes');
    expect(button('Gaps in this article')).toHaveAccessibleDescription('Hypothyroidism');
    await click('Gaps in this article');
    expect(dialog().queryByRole('button', { name: 'Report coeliac disease' })).toBeNull();
  });

  it('separates evidence uncertainty from topics outside the dossier assessment', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    await click('When to revisit the diagnosis');
    const sf = 'Small fibre neuropathy';
    const panel = within(screen.getByRole('dialog'));
    const button = (name: string) => panel.getByRole('button', { name });
    const study = (name: RegExp, part: string) =>
      expect(panel.getByRole('link', { name })).toHaveAttribute(
        'href',
        expect.stringContaining(part),
      );
    await click(sf);
    expect(button('Diabetes')).toHaveAccessibleDescription('Documented possible cause');
    expect(button('Prediabetes')).toHaveAccessibleDescription('Disputed association');
    expect(button('TS-HDS antibodies')).toHaveAccessibleDescription('Research hypothesis');
    const scope = button('Gaps in this article');
    expect(scope).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(scope);
    expect(scope).toHaveAttribute('aria-expanded', 'true');
    study(/Tavee/, '801.full.pdf#page=5');
    expect(panel.getByText(/A topic missing from the map/)).toBeVisible();
    expect(panel.queryByRole('button', { name: 'Coeliac disease' })).toBeNull();
    await click('Prediabetes');
    study(/Asghar/, '24969581');
    study(/Thaisetthawatkul/, '32012301');
    expect(panel.getByText(/did not differ between the prediabetes/)).toBeVisible();
    await click('Disputed association · ' + sf);
    expect(button('Prediabetes')).toHaveFocus();
    expect(scope).toHaveAttribute('aria-expanded', 'true');
    await click('TS-HDS antibodies');
    study(/Levine/, '31650561');
    study(/Chompoopong/, '37294321');
    expect(panel.getByText(/26 of 77/)).toBeVisible();
    await click('My exploration');
    expect(button('Research hypothesis · TS-HDS antibodies')).toHaveAttribute(
      'aria-current',
      'step',
    );
    await click('Return to reading');
    await click(sf);
    expect(button('TS-HDS antibodies')).toHaveFocus();
  });

  it('keeps separate reading paths to one treatment and restores the evidence and group', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    const open = 'Open the fibromyalgia dossier';
    const explore = 'My exploration';
    const sf = 'Small fibre neuropathy';
    const ig = 'IV immunoglobulin';
    const sj = 'Sjögren’s disease';
    const via = 'Conditional guidance · ' + ig;
    const direct = 'Treatment studied · ' + ig;
    const save = 'Save this path';
    const panel = () => within(screen.getByRole('dialog'));
    await click(open);
    await click('When to revisit the diagnosis');
    await click('Fibromyalgia');
    await click('Distinguish from · ' + sf);
    await click('Associations');
    await click(sj);
    await click(via);
    await click(explore);
    expect(panel().getByRole('button', { name: via })).toHaveAttribute('aria-current', 'step');
    await click(save);
    await click('Distinguish from · ' + sf);
    expect(panel().getByRole('button', { name: sj })).toHaveFocus();
    await click('Treatments');
    await click(ig);
    await click(explore);
    await click(save);
    await click('Close dossier');
    await click(open);
    await click(explore);
    expect(panel().getByRole('button', { name: 'Saved map (2)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(panel().getAllByText('Same article')).toHaveLength(2);
    expect(panel().getAllByRole('button', { name: 'Start · Fibromyalgia' })).toHaveLength(1);
    await click(via);
    expect(panel().getByRole('link', { name: /Geerts/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC8205474'),
    );
    await click(sj);
    await click(sf);
    expect(panel().getByRole('button', { name: 'Associations' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await click(explore);
    await click('Saved map (2)');
    await click(direct);
    await click(sf);
    expect(panel().getByRole('button', { name: 'Treatments' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await click(explore);
    await click('Saved map (2)');
    await click('Clear map');
    await click('Confirm removal');
    expect(panel().getByText(/The map is empty/)).toBeVisible();
  });

  it('refocuses on neuropathy and follows reciprocal links without losing the source map', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    await click('When to revisit the diagnosis');
    const panel = within(screen.getByRole('dialog'));
    const button = (name: string) => panel.getByRole('button', { name });
    const link = (name: RegExp, part: string) =>
      expect(panel.getByRole('link', { name })).toHaveAttribute(
        'href',
        expect.stringContaining(part),
      );
    const sf = 'Small fibre neuropathy';
    const toSf = 'Distinguish from · ' + sf;
    const sj = 'Sjögren’s disease';
    const ig = 'IV immunoglobulin';
    await click('Pain');
    fireEvent.click(panel.getByRole('tab', { name: 'Investigations' }));
    await click('Fibromyalgia');
    const topic = 'Skin biopsy and fibromyalgia';
    expect(button(topic)).toHaveAttribute('aria-expanded', 'false');
    await click(toSf);
    expect(button('Causes')).toHaveAttribute('aria-pressed', 'true');
    await click(topic);
    const evidence = within(panel.getByRole('region', { name: topic }));
    expect(evidence.getByText(/11 studies, 591 people/)).toBeVisible();
    expect(evidence.getByText(/Among 46 people/)).toBeVisible();
    expect(evidence.getByRole('link', { name: /Sommer/ })).toHaveAttribute(
      'href',
      'https://pubmed.ncbi.nlm.nih.gov/39726855/',
    );
    await click(topic);
    expect(button('Causes')).toHaveAttribute('aria-pressed', 'true');
    link(/de Greef/, 'PMC5814938');
    await click('Diabetes');
    link(/ADA/, 'dc25-S012');
    await click('Possible manifestation · ' + sf);
    expect(button('Diabetes')).toHaveFocus();
    await click('Associations');
    await click(sj);
    link(/Sène/, '23982054');
    await click('Conditional guidance · ' + ig);
    link(/AANEM/, '37432872');
    link(/Geerts/, 'PMC8205474');
    expect(panel.getByText(/difference was not significant/)).toBeVisible();
    expect(panel.getByText(/Conditional recommendation. Very low certainty/)).toBeVisible();
    await click('Study populations · ' + sf);
    expect(button(sj)).toHaveFocus();
    expect(button('Associations')).toHaveAttribute('aria-pressed', 'true');
    await click('Treatments');
    await click('Lacosamide');
    expect(panel.getByText(/sensitivity analysis of the same trial/)).toBeVisible();
    await click(sf);
    expect(button('Lacosamide')).toHaveFocus();
    await click('Distinguish from · Fibromyalgia');
    expect(button(toSf)).toHaveFocus();
    await click('Diagnosis and other causes');
    expect(button('Fibromyalgia')).toHaveFocus();
    expect(button('Pain')).toHaveAttribute('aria-pressed', 'true');
    expect(panel.getByRole('tab', { name: 'Investigations' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('maps shared symptoms to documented features and targeted investigations', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    await click('When to revisit the diagnosis');
    const panel = within(screen.getByRole('dialog'));
    const button = (name: string) => panel.getByRole('button', { name });
    const investigations = () => panel.getByRole('tab', { name: 'Investigations' });
    expect(button('Tingling')).toHaveAttribute('aria-pressed', 'true');
    expect(button('Small fibre neuropathy')).toHaveAccessibleDescription(
      /Burning in the extremities/,
    );
    expect(panel.queryByRole('button', { name: 'Hypothyroidism' })).toBeNull();
    fireEvent.click(investigations());
    expect(button('Small fibre neuropathy')).toHaveAccessibleDescription(/skin biopsy/);
    await click('Small fibre neuropathy');
    expect(
      panel.getByText(
        /European panel made a strong recommendation despite very low certainty about test accuracy/,
      ),
    ).toBeVisible();
    expect(panel.getByRole('link', { name: /Report · AANEM/ })).toHaveAttribute(
      'href',
      'https://pubmed.ncbi.nlm.nih.gov/41670166/',
    );
    expect(panel.getByRole('link', { name: /EAN/ })).toHaveAttribute(
      'href',
      expect.stringContaining('ene.15831'),
    );
    await click('Diagnosis and other causes');
    expect(button('Small fibre neuropathy')).toHaveFocus();
    expect(investigations()).toHaveAttribute('aria-selected', 'true');
    await click('Carpal tunnel syndrome');
    expect(panel.getByText(/high-quality evidence/)).toBeVisible();
    await click('Diagnosis and other causes');
    await click('Fatigue');
    expect(panel.queryByRole('button', { name: 'Carpal tunnel syndrome' })).toBeNull();
    expect(button('Hypothyroidism')).toHaveAccessibleDescription(/TSH first/);
    await click('Hypothyroidism');
    expect(panel.getByText(/no direct evidence/)).toBeVisible();
    await click('Diagnosis and other causes');
    expect(button('Fatigue')).toHaveAttribute('aria-pressed', 'true');
    expect(button('Hypothyroidism')).toHaveFocus();
    fireEvent.click(panel.getByRole('tab', { name: 'Clinical features' }));
    expect(panel.getByRole('tabpanel', { name: 'Clinical features' })).toBeVisible();
    expect(button('Fibromyalgia')).toHaveAccessibleDescription(/Fatigue with widespread pain/);
    await click('Pain');
    expect(button('Fibromyalgia')).toHaveAccessibleDescription(/at least three months/);
    await click('Rheumatoid arthritis');
    expect(panel.getByText(/Testing must not delay referral/)).toBeVisible();
    await click('Diagnosis and other causes');
    await click('Fibromyalgia');
    expect(panel.getByRole('link', { name: /R\.15/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=11'),
    );
    await click('Diagnosis and other causes');
    await click('Fibromyalgia dossier');
    expect(button('When to revisit the diagnosis')).toHaveFocus();
  });

  it('compares guideline scopes and keeps diagnostic evidence separate', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    const panel = within(screen.getByRole('dialog'));
    const button = (name: string) => panel.getByRole('button', { name });
    const check = (name: RegExp, part: string) =>
      expect(panel.getByRole('link', { name })).toHaveAttribute(
        'href',
        expect.stringContaining(part),
      );
    await click('Compare guidelines');
    await click('Differences');
    expect(panel.queryByRole('button', { name: /Physical activity/ })).toBeNull();
    const question = 'Disagreement · Pregabalin';
    await click(question);
    check(/R\.82/, '#page=26');
    check(/EULAR/, '209724');
    check(/NICE/, 'ng193');
    check(/CDC/, 'rr7103a1');
    expect(panel.getByText(/Review existing treatment/)).toBeVisible();
    await click('Back to comparisons');
    expect(button(question)).toHaveFocus();
    expect(button('Differences')).toHaveAttribute('aria-pressed', 'true');
    await click('FDA');
    await click('US · Approval · Sublingual cyclobenzaprine');
    check(/p\. 14–15/, '219428s000lbl.pdf#page=14');
    expect(
      panel.getByText(/trial 2 the difference was not statistically significant/),
    ).toBeVisible();
    await click('Back to comparisons');
    await click('Fibromyalgia dossier');
    expect(button('Compare guidelines')).toHaveFocus();
    await click('When to revisit the diagnosis');
    await click('Small fibre neuropathy');
    expect(panel.getByText(/The AANEM considers skin biopsy/)).toBeVisible();
    check(/AANEM/, '41670166');
    expect(panel.getByText(/Sommer and Üçeyler caution/)).toBeVisible();
    check(/Sommer/, '39726855');
    check(/Jänsch/, '38283649');
    check(/Devigili/, '31665231');
    await click('Diagnosis and other causes');
    await click('Differential diagnosis · When to look for another cause');
    check(/R\.14/, '#page=11');
    check(/R\.8 /, '#page=9');
    check(/NICE/, 'ng193');
  });

  it('opens the HAS strategy by line with source and comparison returns', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    const panel = () => within(screen.getByRole('dialog'));
    const button = (name: string) => panel().getByRole('button', { name });
    const page = (name: RegExp, n: number) =>
      expect(panel().getByRole('link', { name })).toHaveAttribute(
        'href',
        expect.stringContaining('#page=' + n),
      );
    await click('HAS treatment strategy');
    expect(panel().getByText(/Haute Autorité de santé/)).toBeVisible();
    expect(panel().getByText(/Second-line treatment is optional/)).toBeVisible();
    page(/HAS diagram/, 15);
    const third = 'Third line · Neurostimulation';
    await click(third);
    expect(panel().getByText(/After multidisciplinary review/)).toBeVisible();
    expect(panel().getByText(/specialist chronic pain service/)).toBeVisible();
    page(/R\.98/, 29);
    page(/R\.99/, 29);
    page(/R\.94/, 28);
    await click('All three lines');
    expect(button(third)).toHaveFocus();
    await click('Second line · Medicines and other options');
    page(/R\.61/, 24);
    page(/R\.67/, 25);
    expect(panel().getByText('Spa therapy')).toBeVisible();
    await click('Compare medicines in this dossier');
    expect(panel().getByRole('heading', { name: 'Maintenance medicines' })).toBeVisible();
    await click('Second line');
    expect(button('Compare medicines in this dossier')).toHaveFocus();
    await click('All three lines');
    await click('First line · Initial interventions');
    page(/R\.30/, 16);
    page(/R\.37/, 18);
    await click('All three lines');
    await click('Fibromyalgia dossier');
    expect(button('HAS treatment strategy')).toHaveFocus();
  });

  it('checks combined protocols without confusing them with individual outcome evidence', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    const directory = within(screen.getByRole('dialog'));
    expect(directory.getByText('In this dossier')).toBeVisible();
    expect(directory.queryByRole('button', { name: /Follow pain and sleep/ })).toBeNull();
    await click('Compare treatments');
    const panel = () => within(screen.getByRole('dialog'));
    const choose = (name: RegExp) => fireEvent.click(panel().getByRole('checkbox', { name }));
    expect(
      panel().queryByRole('button', { name: 'Which combinations were studied?' }),
    ).not.toBeInTheDocument();
    await click('Add a goal');
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Sleep' }));
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await click('Which combinations were studied?');
    await click('Details and sources · Integrated CBT for pain and insomnia');
    expect(panel().getByRole('link', { name: /Lami/ })).toHaveAttribute(
      'href',
      expect.stringContaining('Vlaeyen_2018'),
    );
    expect(panel().getByRole('link', { name: /Pathak/ })).toBeVisible();
    await click('Combinations');
    await click('Details and sources · Strength training + CBT for insomnia');
    expect(panel().getByText(/The studies assessed separate interventions/)).toBeVisible();
    expect(panel().getByRole('link', { name: /Larsson/ })).toBeVisible();
    await click('Combinations');
    await click('Treatment options');
    choose(/^Pool exercise/);
    choose(/^Pregabalin/);
    await click('Compare both options');
    expect(panel().getByRole('link', { name: /R\.37/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=18'),
    );
    expect(panel().getByRole('link', { name: /SPIN/ })).toBeVisible();
    await click('Was this pair studied together?');
    expect(panel().getByText(/No joint trial for this pair in this dossier/)).toBeVisible();
    await click('Comparison');
    expect(panel().getByRole('button', { name: 'Was this pair studied together?' })).toHaveFocus();
    await click('Treatment options');
    choose(/^Pool exercise/);
    await click('Show other options (5)');
    choose(/^Duloxetine/);
    await click('Was this pair studied together?');
    expect(panel().getByText(/A trial covers both approaches/)).toBeVisible();
    await click('Details and sources · Duloxetine + pregabalin');
    expect(panel().getByRole('link', { name: /Gilron/ })).toHaveAttribute(
      'href',
      expect.stringContaining('26982602'),
    );
    expect(panel().getByText(/Moderate to severe drowsiness/)).toBeVisible();
    await click('Combinations');
    await click('Treatment options');
    for (const name of [/^Duloxetine/, /^Pregabalin/])
      expect(panel().getByRole('checkbox', { name })).toBeChecked();
  });

  it('combines goals across the full dossier and keeps separate evidence and choices', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    await click('Compare treatments');
    const panel = () => within(screen.getByRole('dialog'));
    const check = (name: RegExp) => panel().getByRole('checkbox', { name });
    const add = async (name: string) => {
      await click('Add a goal');
      fireEvent.click(await screen.findByRole('menuitem', { name }));
      await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    };
    expect(panel().queryByRole('checkbox', { name: /^Pool exercise/ })).not.toBeInTheDocument();
    await add('Sleep');
    expect(panel().getAllByRole('checkbox')).toHaveLength(2);
    fireEvent.click(check(/^Pool exercise/));
    await click(/^Pool exercise · Sleep ·/);
    expect(panel().getByRole('link', { name: /Hudson/ })).toHaveAttribute(
      'href',
      expect.stringContaining('39930945'),
    );
    await click('Treatment options');
    expect(panel().getByRole('button', { name: /^Pool exercise · Sleep ·/ })).toHaveFocus();
    expect(check(/^Pool exercise/)).toBeChecked();
    await click(/^Pool exercise · Pain ·/);
    expect(panel().getByRole('link', { name: /Correyero/ })).toHaveAttribute(
      'href',
      expect.stringContaining('37460329'),
    );
    await click('Treatment options');
    await click('Show other options (5)');
    expect(panel().getAllByRole('checkbox')).toHaveLength(7);
    fireEvent.click(check(/^CBT for insomnia/));
    await click('Hide other options');
    expect(check(/^CBT for insomnia/)).toBeChecked();
    await click('Compare both options');
    const table = panel().getByRole('table', { name: 'Effects by goal' });
    expect(within(table).getAllByText('Priority')).toHaveLength(2);
    await click('Treatment options');
    await add('Physical function');
    expect(check(/^CBT for insomnia/)).toBeChecked();
    expect(check(/^Pool exercise/)).toBeChecked();
    await click('Remove Pain');
    await click('Remove Daily tasks');
    expect(panel().getByRole('button', { name: 'Sleep' })).toHaveAttribute('aria-pressed', 'true');
    expect(check(/^Pool exercise/)).toBeChecked();
  });

  it('explores treatments by goal before comparing and keeps the selected pair', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    await click('Compare treatments');
    const panel = () => within(screen.getByRole('dialog'));
    const box = (name: RegExp) => panel().getByRole('checkbox', { name });
    expect(panel().getAllByRole('checkbox')).toHaveLength(4);
    await click('Sleep');
    expect(panel().getByRole('button', { name: 'Sleep' })).toHaveAttribute('aria-pressed', 'true');
    expect(panel().getByText(/Better sleep on average/)).toBeVisible();
    fireEvent.click(box(/^CBT for insomnia/));
    await click('Details and sources · CBT for insomnia');
    expect(panel().getByRole('link', { name: /Pathak/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC12316380'),
    );
    await click('Treatment options');
    expect(box(/^CBT for insomnia/)).toBeChecked();
    fireEvent.click(box(/^Amitriptyline/));
    await click('Compare both options');
    const table = panel().getByRole('table', { name: 'Effects by goal' });
    expect(table.querySelector('tbody th')).toHaveTextContent('Sleep');
    expect(panel().getByRole('heading', { name: 'How studies assess sleep' })).toBeVisible();
    await click('Treatment options');
    await click('Daily tasks');
    expect(box(/^CBT for insomnia/)).toBeChecked();
    expect(box(/^Amitriptyline/)).toBeChecked();
    await click('Show all 7 options');
    expect(panel().getAllByRole('checkbox')).toHaveLength(7);
    await click('Details and sources · Amitriptyline');
    expect(panel().getByText(/Missing information cannot/)).toBeVisible();
    await click('Treatment options');
    await click('Clear');
    await click('Fatigue');
    expect(panel().getAllByRole('checkbox')).toHaveLength(4);
    expect(box(/^Strength training/)).not.toBeChecked();
  });

  it('compares four outcomes for a fixed pair and restores the selected evidence cell', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    await click('Compare treatments');
    const panel = () => within(screen.getByRole('dialog'));
    const box = (name: RegExp) => panel().getByRole('checkbox', { name });
    fireEvent.click(box(/^Strength training/));
    fireEvent.click(box(/^Duloxetine/));
    await click('Compare both options');
    const table = () => within(panel().getByRole('table', { name: 'Effects by goal' }));
    for (const goal of ['Pain', 'Sleep', 'Fatigue', 'Physical function']) {
      expect(table().getByText(goal)).toBeVisible();
      expect(
        table().getAllByRole('button', { name: new RegExp(' · ' + goal + ' · ') }),
      ).toHaveLength(2);
    }
    const walk = /^Strength training · Physical function ·/;
    await click(walk);
    expect(panel().getByText(/Distance improved more/)).toBeVisible();
    expect(panel().getByRole('link', { name: /Larsson/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC4489359'),
    );
    await click('Comparison');
    expect(table().getByRole('button', { name: walk })).toHaveFocus();
    await click(/^Duloxetine · Physical function ·/);
    expect(panel().getByText(/3.32 points out of 100/)).toBeVisible();
    expect(panel().getByRole('link', { name: /Arnold/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC2781036'),
    );
    expect(panel().queryByRole('table')).not.toBeInTheDocument();
    await click('Comparison');
    await click(/^Duloxetine · Pain ·/);
    expect(panel().getByRole('table', { name: 'At least 50% pain relief' })).toBeVisible();
    await click('Comparison');
    await click('In practice · Duloxetine');
    expect(panel().getByRole('link', { name: /ANSM/ })).toHaveAttribute(
      'href',
      expect.stringContaining('63042240'),
    );
    await click('Comparison');
    await click('Treatment options');
    expect(box(/^Strength training/)).toBeChecked();
    expect(box(/^Duloxetine/)).toBeChecked();
    fireEvent.click(box(/^Strength training/));
    fireEvent.click(box(/^Pregabalin/));
    await click('Compare both options');
    expect(table().queryByText('Strength training')).not.toBeInTheDocument();
    await click(/^Pregabalin · Physical function ·/);
    expect(panel().getByRole('link', { name: /EULAR/ })).toBeVisible();
    expect(panel().queryByRole('table')).not.toBeInTheDocument();
  });

  it('compares fatigue across treatment families without implying a fatigue indication', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    await click('Reduce fatigue');
    const panel = () => within(screen.getByRole('dialog'));
    const box = (name: RegExp) => panel().getByRole('checkbox', { name });
    const assessment = panel().getByText(/What to check first/);
    fireEvent.click(assessment);
    expect(panel().getByRole('link', { name: /R.8 / })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=9'),
    );
    expect(panel().getByRole('link', { name: /R.55/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=22'),
    );
    fireEvent.click(assessment);
    expect(panel().getAllByRole('checkbox')).toHaveLength(4);
    expect(panel().getByText('Medicines used mainly for pain')).toBeVisible();
    fireEvent.click(box(/^Strength training/));
    fireEvent.click(box(/^Duloxetine/));
    await click('Compare both options');
    const table = () => within(panel().getByRole('table', { name: 'What changes in fatigue?' }));
    expect(table().getByText(/physical fatigue decreased/)).toBeVisible();
    expect(table().getByText(/pooled with milnacipran/)).toBeVisible();
    expect(table().getByText(/uncontrolled hypertension/)).toBeVisible();
    expect(table().queryByText(/36%|23%/)).not.toBeInTheDocument();
    await click('Details and sources · Duloxetine');
    for (const [name, url] of [
      [/Welsch/, '29489029'],
      [/Arnold/, 'PMC3218901'],
      [/R.78/, '#page=26'],
      [/ANSM/, '63042240'],
    ] as const) {
      expect(panel().getByRole('link', { name })).toHaveAttribute(
        'href',
        expect.stringContaining(url),
      );
    }
    await click('Comparison');
    expect(table().getByRole('button', { name: 'Details and sources · Duloxetine' })).toHaveFocus();
    await click('Fatigue options');
    expect(box(/^Strength training/)).toBeChecked();
    expect(box(/^Duloxetine/)).toBeChecked();
    await click('Clear');
    fireEvent.click(box(/^Coping skills/));
    fireEvent.click(box(/^Pregabalin/));
    await click('Compare both options');
    expect(table().getByText(/very small reduction in fatigue/i)).toBeVisible();
    expect(table().queryByText(/22%|14%|quality of sleep/)).not.toBeInTheDocument();
    expect(panel().getByRole('link', { name: /Ann. 6/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=44'),
    );
    await click('Details and sources · Coping skills');
    expect(panel().getByRole('link', { name: /Bernardy/ })).toHaveAttribute(
      'href',
      expect.stringContaining('28984402'),
    );
  });

  it('compares sleep outcomes across treatments without importing pain responder rates', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    await click('Improve sleep');
    const panel = () => within(screen.getByRole('dialog'));
    const box = (name: RegExp) => panel().getByRole('checkbox', { name });
    const assessment = panel().getByText(/Review the HAS assessment/);
    fireEvent.click(assessment);
    expect(panel().getByText(/benzodiazepine hypnotics/)).toBeVisible();
    expect(panel().getByRole('link', { name: /R.55/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=22'),
    );
    fireEvent.click(assessment);
    expect(panel().getAllByRole('checkbox')).toHaveLength(4);
    fireEvent.click(box(/^CBT for insomnia/));
    fireEvent.click(box(/^Amitriptyline/));
    await click('Compare both options');
    const table = () =>
      within(panel().getByRole('table', { name: 'What changes in sleep quality?' }));
    expect(table().getByText(/better sleep than controls/)).toBeVisible();
    expect(table().getByText(/no clear benefit over controls/)).toBeVisible();
    expect(table().getByText(/Drowsiness, dry mouth/)).toBeVisible();
    await click('Details and sources · Amitriptyline');
    for (const [name, url] of [
      [/Pathak/, 'PMC12316380'],
      [/R.76/, '#page=26'],
      [/ANSM/, '65892928'],
    ] as const) {
      expect(panel().getByRole('link', { name })).toHaveAttribute(
        'href',
        expect.stringContaining(url),
      );
    }
    await click('Comparison');
    expect(
      table().getByRole('button', { name: 'Details and sources · Amitriptyline' }),
    ).toHaveFocus();
    await click('Sleep options');
    expect(box(/^CBT for insomnia/)).toBeChecked();
    expect(box(/^Amitriptyline/)).toBeChecked();
    await click('Clear');
    fireEvent.click(box(/^Pool exercise/));
    fireEvent.click(box(/^Pregabalin/));
    await click('Compare both options');
    expect(table().getByText(/Evidence is weak/)).toBeVisible();
    expect(table().getByText(/Small average improvement/)).toBeVisible();
    expect(table().queryByText(/22%|14%|pain relief/)).not.toBeInTheDocument();
    await click('Details and sources · Pool exercise');
    expect(panel().getByRole('link', { name: /Hudson/ })).toHaveAttribute(
      'href',
      expect.stringContaining('39930945'),
    );
  });

  it('distinguishes a medicine comparison from prescribing and restores the original pain pair', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    const panel = () => within(screen.getByRole('dialog'));
    const box = (name: RegExp) => panel().getByRole('checkbox', { name });
    await click('Persistent pain despite care');
    fireEvent.click(box(/Continuous background pain/));
    fireEvent.click(box(/Localised flare/));
    await click('Compare both options');
    await click(/Details and sources · Discussing medication/);
    await click('Compare medicines');
    expect(panel().getByText(/specifically authorised for fibromyalgia/)).toBeVisible();
    expect(panel().getAllByRole('checkbox')).toHaveLength(5);
    fireEvent.click(box(/^Gabapentin /));
    fireEvent.click(box(/^Pregabalin /));
    await click('Compare both medicines');
    const table = () => within(panel().getByRole('table', { name: 'Maintenance medicines' }));
    expect(table().getByText(/Insufficient data/)).toBeVisible();
    expect(table().getByText(/22% with treatment, 14% with placebo/)).toBeVisible();
    expect(table().getByText(/misuse and dependence/)).toBeVisible();
    expect(table().getByText('Possible side effects')).toBeVisible();
    await click('Details and sources · Pregabalin');
    expect(panel().getByRole('link', { name: /Moore/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC12048062'),
    );
    expect(panel().getByRole('link', { name: /ANSM/ })).toHaveAttribute(
      'href',
      expect.stringContaining('69158248'),
    );
    expect(panel().getByRole('link', { name: /R.82/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=26'),
    );
    await click('Comparison');
    await click('Medicines');
    expect(box(/^Gabapentin /)).toBeChecked();
    await click('Role of medication');
    expect(panel().getByRole('button', { name: 'Compare medicines' })).toHaveFocus();
    await click('Comparison');
    await click('Choose options');
    expect(box(/Continuous background pain/)).toBeChecked();
    expect(box(/Localised flare/)).toBeChecked();
    await click('Fibromyalgia dossier');
    await click('Maintenance medicines');
    expect(box(/^Gabapentin /)).not.toBeChecked();
    fireEvent.click(box(/^Amitriptyline /));
    fireEvent.click(box(/^Duloxetine /));
    await click('Compare both medicines');
    expect(table().getByText(/publication bias/)).toBeVisible();
    expect(table().getByText(/36% with treatment, 23% with placebo/)).toBeVisible();
    expect(table().getByText(/uncontrolled hypertension/)).toBeVisible();
  });

  it('opens the fibromyalgia dossier from a brief and keeps trial outcomes separate from guidance', async () => {
    await start();
    await click(/Can acupuncture/);
    await click('Read the HAS position');
    await click('Open the fibromyalgia dossier');
    const panel = () => within(screen.getByRole('dialog'));
    expect(panel().getByText('Demo · Unvalidated')).toBeVisible();
    const pain = 'Persistent pain despite care';
    await click(pain);
    const byName = (name: RegExp) => panel().getByRole('checkbox', { name });
    expect(panel().getByRole('button', { name: 'Compare (0/2)' })).toBeDisabled();
    fireEvent.click(byName(/Localised flare/));
    expect(panel().getByRole('button', { name: 'Compare (1/2)' })).toBeDisabled();
    fireEvent.click(byName(/Treatment-resistant pain/));
    expect(byName(/Fear of movement/)).toBeDisabled();
    await click('Compare both options');
    const matrix = within(panel().getByRole('table', { name: 'Compare two options' }));
    expect(matrix.getByText(/1.2 points lower/)).toBeVisible();
    expect(matrix.getByText(/40.4% of women/)).toBeVisible();
    await click(/Details and sources · Electrical/);
    expect(panel().getByRole('link', { name: /R.98/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=29'),
    );
    expect(panel().getByRole('link', { name: /Dailey/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC13032160'),
    );
    await click('Comparison');
    await click(/Details and sources · Motor cortex/);
    const table = within(panel().getByRole('table', { name: /at least 50% pain reduction/ }));
    expect(table.getByRole('row', { name: /8 weeks/ })).toHaveTextContent('8 weeks40.4%18.4%');
    expect(table.getByRole('row', { name: /16 weeks/ })).toHaveTextContent('16 weeks19.2%22.4%');
    expect(panel().getByText(/did not compare rTMS with acupuncture/)).toBeVisible();
    expect(panel().getByRole('link', { name: /Silva/ })).toHaveAttribute(
      'href',
      expect.stringContaining('PMC12106861'),
    );
    expect(panel().getByRole('link', { name: /R.99/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=29'),
    );
    await click('Comparison');
    await click('Choose options');
    expect(byName(/Localised flare/)).toBeChecked();
    expect(byName(/Treatment-resistant pain/)).toBeChecked();
    await click('Clear');
    expect(byName(/Localised flare/)).not.toBeChecked();
    await click(/Details and sources · Multidisciplinary/);
    expect(panel().getByRole('link', { name: /R.39/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=18'),
    );
    await click('Choose options');
    await click('Fibromyalgia dossier');
    expect(panel().getByRole('button', { name: pain })).toHaveFocus();
    await click('Acupuncture across countries');
    expect(panel().getByRole('link', { name: /R.106/ })).toHaveAttribute(
      'href',
      expect.stringContaining('#page=30'),
    );
    expect(panel().getByRole('link', { name: /EULAR/ })).toHaveAttribute(
      'href',
      expect.stringContaining('209724'),
    );
    expect(panel().getByRole('link', { name: /NICE/ })).toHaveAttribute(
      'href',
      expect.stringContaining('ng193'),
    );
    expect(panel().getByText(/chronic primary pain from age 16/)).toBeVisible();
    await click('Close dossier');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'What about physical activity?' })).toBeVisible();
    await click(/· Fibromyalgia dossier$/);
    expect(panel().getByRole('heading', { name: 'Adult fibromyalgia' })).toBeVisible();
    await click('Back to brief');
    expect(screen.getByRole('button', { name: 'Scientific analysis' })).toBeVisible();
  });

  it('returns to Home on the first tap after reloading a previous workspace entry', async () => {
    render(
      <MemoryRouter
        initialEntries={[{ pathname: '/', key: 'reloaded', state: { fromKnowledgeHome: 'prior' } }]}
      >
        <AppThemeProvider>
          <WorkbenchHomeView />
        </AppThemeProvider>
      </MemoryRouter>,
    );
    const name = 'Term, question, source or ID';
    const input = await screen.findByRole('textbox', { name });
    fireEvent.change(input, { target: { value: 'Acupuncture' } });
    await click('Contribute');
    await click('Home');
    expect(await screen.findByRole('textbox', { name })).toHaveValue('Acupuncture');
  });

  it('coordinates one Jin dossier across three cards and resumes at the next outcome', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'Acupuncture' } });
    await click('Contribute');
    const entry = 'Acupuncture · Jin et al. (2026)';
    await click(entry);
    const panel = () => within(screen.getByRole('dialog'));
    const tap = (name: string | RegExp) => fireEvent.click(panel().getByRole('button', { name }));
    expect(panel().getByRole('link', { name: 'PubMed abstract' })).toHaveAttribute(
      'href',
      'https://pubmed.ncbi.nlm.nih.gov/41919066/#abstract',
    );
    tap('Find affected cards');
    expect(panel().getByText('3 cards to check')).toBeVisible();
    tap(/Acupuncture and fatigue/i);
    expect(panel().getByText('Discrepancy to examine')).toBeVisible();
    tap('Back to affected cards');
    tap('Organize the review');
    expect(panel().getByText(/Current cards remain unchanged/)).toBeVisible();
    tap(/Defer · .*fatigue/i);
    expect(panel().getByRole('button', { name: 'Send one dossier' })).toBeDisabled();
    fireEvent.change(panel().getByRole('textbox', { name: 'Reason for deferral' }), {
      target: { value: 'Compare the two time windows' },
    });
    tap('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await click('Home');
    await click('Contributions · 1');
    await click(entry);
    expect(panel().getByRole('textbox', { name: 'Reason for deferral' })).toHaveValue(
      'Compare the two time windows',
    );
    tap(/Include again · .*fatigue/i);
    tap('Send one dossier');
    tap('View reviewer queue');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getAllByRole('button', { name: entry })).toHaveLength(1);
    expect(screen.getByRole('tab', { name: 'Review · 1' })).toBeVisible();
    const privateWork = screen.getByText('Personal work').closest('details');
    expect(privateWork).not.toHaveAttribute('open');
    expect(screen.getByText(/Sent to the reviewer.*No findings recorded/)).toBeVisible();
    await click(entry);
    tap('Check methods');
    fireEvent.change(panel().getByRole('textbox'), {
      target: { value: 'Separate mixed controls' },
    });
    tap('Record finding');
    tap('Close');
    await click('Home');
    expect(screen.queryByRole('button', { name: 'Contributions · 1' })).toBeNull();
    expect(screen.getByText('Awaiting reviewer feedback')).toBeVisible();
    await click('Track review');
    expect(panel().getByText('Separate mixed controls')).toBeVisible();
    expect(panel().queryByRole('button', { name: 'Send one dossier' })).toBeNull();
    tap('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await click('Home');
    await click('Reviews · 1');
    expect(screen.getByText(/Methods checked.*Outcome review pending/)).toBeVisible();
    await click(entry);
    expect(panel().queryByRole('button', { name: 'Check methods' })).toBeNull();
    expect(panel().getByText('Methods already checked')).toBeVisible();
    expect(panel().getByText('Separate mixed controls')).toBeVisible();
  });

  it('schedules both topics, receives FIRST immediately and returns to a deduplicated summary', async () => {
    await start();
    await click('Subscriptions');
    const subscriptions = within(await screen.findByRole('dialog'));
    fireEvent.click(subscriptions.getByRole('checkbox', { name: 'Fibromyalgia' }));
    fireEvent.click(subscriptions.getByRole('checkbox', { name: 'Acupuncture' }));
    expect(subscriptions.getByText('3 followed cards')).toBeVisible();
    fireEvent.click(subscriptions.getByRole('radio', { name: 'Weekly summary' }));
    fireEvent.change(subscriptions.getByRole('combobox'), { target: { value: '4' } });
    await click('Save preferences');
    await click('Simulate a week');
    expect(await screen.findByText('2 updates pending')).toBeVisible();
    expect(screen.queryByText('Guidance revised')).toBeNull();
    expect(screen.getByText('Urgent alert')).toBeVisible();
    await click(/^Skip to Thursday/);
    const summary = within(await screen.findByRole('dialog'));
    expect(summary.getAllByText('Acupuncture and fibromyalgia')).toHaveLength(1);
    expect(summary.getAllByText('Unread')).toHaveLength(2);
    await click(/^Guidance revised .*Acupuncture and fibromyalgia/);
    expect(await screen.findByRole('button', { name: 'What changed and why' })).toBeVisible();
    await click('Back to summary');
    expect(within(await screen.findByRole('dialog')).getAllByText('Unread')).toHaveLength(1);
    await click('Close');
    await click('End simulation');
    await click('Subscriptions');
    expect(await screen.findByRole('combobox')).toHaveValue('4');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Fibromyalgia' }));
    await click('Close');
    await click('Subscriptions');
    expect(await screen.findByRole('checkbox', { name: 'Fibromyalgia' })).toBeChecked();
  });

  it('triages followed cards without clearing a suspension or replacing personal subscriptions', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'Acupuncture' } });
    await click('Read the HAS position');
    await click('Follow');
    await click('Follow card');
    await click('Home');
    expect(await screen.findByRole('textbox')).toHaveValue('Acupuncture');
    expect(screen.queryByRole('button', { name: 'Simulate following 3 cards' })).toBeNull();
    await click('Clear search');
    await click('Simulate following 3 cards');
    expect(await screen.findByText('Unread · 3')).toBeVisible();
    await click(/^Urgent alert .*FIRST questionnaire/);
    expect(await screen.findByText('Card suspended')).toBeVisible();
    await click('Back to notifications');
    await click('Unread · 2');
    await click('1 suspension is still active.');
    expect(
      await within(screen.getByRole('dialog')).findByText('Active suspension', { exact: false }),
    ).toBeVisible();
    await click('All · 3');
    await click('Mark routine updates as read');
    await click('Unread · 1');
    expect(
      within(await screen.findByRole('dialog')).queryByText('Specialist advice · R17'),
    ).toBeNull();
    await click(/Acupuncture and fibromyalgia/);
    expect(await screen.findByRole('button', { name: 'What changed and why' })).toBeVisible();
    await click('Back to notifications');
    expect(await screen.findByText('All notifications have been read.')).toBeVisible();
    await click('Close');
    await click('Leave the follow simulation');
    expect(await screen.findByRole('button', { name: 'Followed cards · 1' })).toBeVisible();
  });

  it('reappraises a dossier and notifies followers only after local publication', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'Acupuncture' } });
    await click('Read the HAS position');
    await click('Follow');
    await click('Follow card');
    await click('Workspace');
    fireEvent.click(await screen.findByRole('tab', { name: 'Review' }));
    fireEvent.click(await screen.findByText('Guided exercises'));
    const entry = 'Acupuncture · Revisit guidance';
    await click(entry);
    const dialog = () => within(screen.getByRole('dialog'));
    const button = (name: string) => dialog().getByRole('button', { name });
    const tap = (name: string) => fireEvent.click(button(name));
    const select = (name: string) => fireEvent.click(dialog().getByRole('radio', { name }));
    const reason = (value: string) =>
      fireEvent.change(dialog().getByRole('textbox'), { target: { value } });
    expect(dialog().getByText('Before 4 weeks')).toBeVisible();
    tap('Compare consensus versions');
    tap('2019 dossier');
    expect(dialog().getByText(/Short-term relief is plausible/)).toBeVisible();
    tap('With 2024 review');
    tap('Decide on consensus');
    select('Adopt this interpretation');
    reason('Short-term benefit is not established.');
    expect(button('Revise dossier consensus')).toBeDisabled();
    fireEvent.click(dialog().getByRole('checkbox'));
    tap('Revise dossier consensus');
    expect(dialog().getByText('Short-term benefit is not established.')).toBeVisible();
    tap('Decide on the card');
    select('Open a guidance revision');
    expect(button('Open revision')).toBeDisabled();
    reason('Reconsider the wording.');
    tap('Open revision');
    tap('View contributor queue');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await click(entry);
    expect(dialog().getByText('Reconsider the wording.')).toBeVisible();
    reason('Insufficient evidence of short-term relief.');
    tap('Resubmit for review');
    tap('View reviewer queue');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await click(entry);
    expect(dialog().getByText('Insufficient evidence of short-term relief.')).toBeVisible();
    tap('Check wording');
    select('Approve this wording locally');
    reason('Timing and uncertainty explicit.');
    tap('Approve without publishing');
    expect(dialog().getByText('Wording approved · Unpublished')).toBeVisible();
    tap('Prepare publication');
    expect(button('Publish in demo')).toBeDisabled();
    fireEvent.click(dialog().getByRole('checkbox'));
    reason('New guidance on short-term relief.');
    expect(button('Publish in demo')).toBeDisabled();
    fireEvent.click(dialog().getByRole('checkbox'));
    tap('Publish in demo');
    tap('View practitioner home');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText('New guidance on short-term relief.')).toBeVisible();
    await click(/^Read revised card/);
    expect(await screen.findByText('Insufficient evidence of short-term relief.')).toBeVisible();
    expect(screen.queryByText('Timing and uncertainty explicit.')).toBeNull();
    await click('What changed and why');
    expect(dialog().getByText(/Previous wording from 2019/)).toBeVisible();
    expect(dialog().getByRole('link')).toHaveAttribute(
      'href',
      'https://journals.sagepub.com/doi/pdf/10.1177/1759720X241271775#page=6',
    );
    tap('View numerical results');
    expect(dialog().getByText('Before 4 weeks')).toBeVisible();
    tap('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await click('Home');
    expect(await screen.findByRole('button', { name: 'Followed cards · 1' })).toBeVisible();
    expect(screen.queryByText('Mark as read')).toBeNull();
  });
  it('routes linked corrections to the contributor and brings both back to the reviewer', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'Acupuncture' } });
    await click('Review');
    fireEvent.click(await screen.findByText('Guided exercises'));
    const entry = 'Acupuncture · Li (2025)';
    await click(entry);
    const dialog = () => within(screen.getByRole('dialog'));
    const button = (name: string) => dialog().getByRole('button', { name });
    const tap = (name: string) => fireEvent.click(button(name));
    expect(dialog().getByRole('link', { name: /Table II/ })).toHaveAttribute(
      'href',
      'https://www.clinexprheumatol.org/article.asp?a=22221#page=5',
    );
    tap('See graph impact');
    expect(dialog().getByText('Primary outcome')).toBeVisible();
    tap('Current version');
    expect(dialog().queryByText('Primary outcome')).toBeNull();
    tap('Proposed addition');
    tap('See card impact');
    tap('Request changes');
    const card = dialog().getByRole('textbox', { name: 'Practitioner card' });
    fireEvent.change(card, { target: { value: '   ' } });
    expect(button('Send to contributor')).toBeDisabled();
    fireEvent.change(card, { target: { value: 'Clarify who was studied' } });
    tap('Send to contributor');
    tap('View contributor queue');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await click(entry);
    expect(dialog().getByText('Clarify who was studied')).toBeVisible();
    tap('Prepare corrections');
    expect(button('Resubmit for review')).toBeDisabled();
    tap('Preview branch');
    tap('Add branch to draft');
    fireEvent.change(dialog().getByRole('textbox'), {
      target: { value: 'Cold sensitivity was the primary outcome.' },
    });
    tap('Resubmit for review');
    tap('View reviewer queue');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await click(entry);
    tap('Check graph');
    expect(button('Approve graph')).toBeDisabled();
    fireEvent.change(dialog().getByRole('textbox'), { target: { value: 'Separate comparator' } });
    tap('Approve graph');
    expect(dialog().getByText('Cold sensitivity was the primary outcome.')).toBeVisible();
    tap('Check wording');
    fireEvent.change(dialog().getByRole('textbox'), { target: { value: 'Scoped to population' } });
    tap('Approve card');
    expect(dialog().getByText('Clarify who was studied')).toBeVisible();
    expect(dialog().getByText('Separate comparator')).toBeVisible();
    expect(dialog().getByText('Scoped to population')).toBeVisible();
  });
  it('keeps contribution review progress and signs the practitioner wording separately', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'Acupuncture' } });
    await click('Review');
    fireEvent.click(await screen.findByText('Guided exercises'));
    const entry = 'Acupuncture · What Zheng (2022) adds';
    await click(entry);
    const dialog = () => within(screen.getByRole('dialog'));
    const tap = (name: string) => fireEvent.click(dialog().getByRole('button', { name }));
    tap('Inspect papers');
    expect(dialog().getByText('10 already mapped')).toBeVisible();
    tap('Mawla (2021)');
    expect(dialog().getByRole('link', { name: /DOI/ })).toHaveAttribute(
      'href',
      'https://doi.org/10.1002/art.41620',
    );
    tap('Mark as checked');
    tap('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await click('Home');
    await click('Reviews · 1');
    await click(entry);
    tap('Inspect papers');
    expect(dialog().getByText('Checked')).toBeVisible();
    tap('Inspect the pooled result');
    expect(dialog().queryByRole('button', { name: 'Decide on the graph' })).toBeNull();
    tap('Check next paper');
    expect(dialog().getByText('Sprott (1998)')).toBeVisible();
    tap('Mark as checked');
    tap('Inspect the pooled result');
    tap('Decide on the graph');
    const sign = (name: string, reason: string) => {
      const action = dialog().getByRole('button', { name });
      expect(action).toBeDisabled();
      fireEvent.change(dialog().getByRole('textbox'), { target: { value: reason } });
      expect(action).toBeDisabled();
      fireEvent.click(dialog().getByRole('checkbox'));
      fireEvent.click(action);
    };
    sign('Approve graph and review card', 'Already covered');
    expect(dialog().getByText(/1.13 cm lower/)).toBeVisible();
    tap('Decide on the card');
    sign('Approve card', 'Guidance unchanged');
    expect(dialog().getByText('Already covered')).toBeVisible();
    expect(dialog().getByText('Guidance unchanged')).toBeVisible();
    expect(dialog().getByText('Card approved · Unpublished')).toBeVisible();
    tap('View approved card');
    expect(dialog().queryByRole('button', { name: 'Decide on the card' })).toBeNull();
    tap('Back to workspace');
    await click('Home');
    expect(screen.queryByRole('button', { name: 'Reviews · 1' })).toBeNull();
  });
  it('keeps approval private and restores fatigue separately from the summary', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'Acupuncture' } });
    await click('Review');
    fireEvent.click(await screen.findByText('Guided exercises'));
    await click('Acupuncture · Retraction');
    const dialog = within(await screen.findByRole('dialog'));
    const tap = (name: string) => fireEvent.click(dialog.getByRole('button', { name }));
    const tab = (name: string) => fireEvent.click(dialog.getByRole('tab', { name }));
    tap('Simulate retraction');
    tap('Record retraction');
    tap('Review 3 cards');
    tap('Warn · Pain card');
    tap('Suspend · Fatigue card');
    tap('Suspend · Summary card');
    tap('Confirm 3 decisions');
    tab('Graph');
    tap('Examine another source');
    tap('Link this result to fatigue');
    tap('Review fatigue card');
    tap('Approve this wording');
    tap('Close');
    await click('Home');
    expect(screen.queryByText('Acupuncture · 1 unread update')).toBeNull();
    await click('Acupuncture · 3 exercise cards');
    expect(screen.getAllByText('Card suspended')).toHaveLength(2);
    await click('Close');
    await click('Review');
    fireEvent.click(await screen.findByText('Guided exercises'));
    await click('Acupuncture · Retraction');
    await click('Resume publication');
    await click('Restore fatigue card');
    await click('Close');
    await click('Home');
    await click('Acupuncture · 1 unread update');
    expect(screen.getByText('The summary requires separate approval.')).toBeVisible();
    await click(/Card restored Unread Fatigue at six months/);
    expect(screen.getByText(/In this trial, the fatigue score/)).toBeVisible();
    await click('Close');
    expect(
      await screen.findByRole('button', { name: 'Acupuncture · 3 exercise cards' }),
    ).toBeVisible();
  });

  it('keeps retracted findings out of current readings and opens a read-only exercise from Home', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'Acupuncture' } });
    await click('Review');
    fireEvent.click(await screen.findByText('Guided exercises'));
    await click('Acupuncture · Retraction');
    await click('Simulate retraction');
    await click('Record retraction');
    await click('Before');
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('tab', { name: 'Cards' }));
    expect(dialog.getAllByText('Under review')).toHaveLength(3);
    fireEvent.click(dialog.getByRole('tab', { name: 'Decisions' }));
    await click('Warn · Pain card');
    await click('Suspend · Fatigue card');
    expect(dialog.getByRole('button', { name: 'Confirm 3 decisions' })).toBeDisabled();
    await click('Suspend · Summary card');
    await click('Confirm 3 decisions');
    expect(dialog.getAllByText('Card suspended')).toHaveLength(2);
    await click('Close');
    await click('Home');
    await click('Acupuncture · 3 exercise cards');
    const practitioner = within(await screen.findByRole('dialog'));
    expect(practitioner.queryByRole('tab')).toBeNull();
    await click(/Card suspended Fatigue at six months/);
    expect(practitioner.getByText(/The previous answer is suspended/)).toBeVisible();
    expect(practitioner.queryByText(/Only the fictional SIM-A meta-analysis reports/)).toBeNull();
  });

  it('follows a card explicitly, marks a suspension read and returns to the current notice', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'Acupuncture' } });
    await click('Read the HAS position');
    await click('Follow');
    await click('Follow card');
    await click('Workspace');
    fireEvent.click(await screen.findByRole('tab', { name: 'Review' }));
    fireEvent.click(await screen.findByText('Guided exercises'));
    await click('Acupuncture · Warning and suspension');
    await click('Suspend the card');
    fireEvent.change(await screen.findByRole('textbox'), {
      target: { value: 'Benefit under review.' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    await click('Confirm suspension');
    await click('Home');
    expect(
      await screen.findByRole('button', { name: 'Followed cards · 1 · 1 update' }),
    ).toBeVisible();
    expect(screen.queryByText('Mark as read')).toBeNull();
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: '' } });
    await click('Mark as read');
    expect(await screen.findByText('Notice read. The card remains suspended.')).toBeVisible();
    expect(screen.queryByText('Mark as read')).toBeNull();
    await click(/^Read the notice · Can acupuncture/);
    expect(await screen.findByText('Card temporarily suspended')).toBeVisible();
    await click('Following');
    await click('Unfollow');
    await click('Home');
    expect(screen.queryByText('Followed cards')).toBeNull();
    expect(await screen.findByText('Card suspended')).toBeVisible();
  });

  it('keeps suspended wording out of the card and exposes the disputed source from search', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'Acupuncture' } });
    await click('Review');
    fireEvent.click(await screen.findByText('Guided exercises'));
    await click('Acupuncture · Warning and suspension');
    await click('Suspend the card');
    const confirm = await screen.findByRole('button', { name: 'Confirm suspension' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'A new review questions the size of the benefit.' },
    });
    expect(confirm).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(confirm);
    expect(await screen.findByText('Card temporarily suspended')).toBeVisible();
    await click('Home');
    expect(await screen.findByText('Card suspended')).toBeVisible();
    await click('Read the notice');
    expect(await screen.findByText('Card temporarily suspended')).toBeVisible();
    expect(screen.queryByText(/Acupuncture may be discussed/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Publication history' })).toBeNull();
    await click('Why was it suspended?');
    const panel = within(await screen.findByRole('dialog'));
    expect(panel.getByText(/Araya-Quintanilla et al/)).toBeVisible();
    expect(panel.getByText(/the certainty of evidence was low/)).toBeVisible();
    expect(panel.getByText('A new review questions the size of the benefit.')).toBeVisible();
  });

  it('resumes a source draft and an independent finding through separate queues', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'Acupuncture' } });
    await click('Contribute');
    await click('Document this question');
    await click('Choose a source');
    await click('Close');
    await click('Home');
    await click('Contributions · 1');
    expect(screen.queryByText('Compare drafts')).toBeNull();
    await click(/^Resume · Can acupuncture/);
    expect(await screen.findByRole('combobox')).toBeVisible();
    await click('Close');
    fireEvent.click(await screen.findByRole('tab', { name: 'Review' }));
    await click('Compare drafts');
    await click('My reviews');
    expect(screen.queryByText(/AC9|AC2|findings left/)).toBeNull();
    await click(/^Resume · Can acupuncture/);
    await click('Authorize comparison');
    await click(/AC2/);
    await click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await click('My reviews');
    await click('Home');
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'R17' } });
    await click('Reviews · 1');
    expect(screen.queryByText('Document this question')).toBeNull();
    await click(/^Resume at AC2/);
    expect(within(await screen.findByRole('dialog')).getByText(/AC2/)).toBeVisible();
  });

  it('keeps the query and separates a card, its evidence and independent editing', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'Acupuncture' } });
    expect(screen.queryByText(/1.13 cm lower/)).toBeNull();
    await click('Contribute');
    expect(await screen.findByText('Document this question')).toBeVisible();
    expect(screen.queryByText(/1.13 cm lower/)).toBeNull();
    await click('Home');
    expect(await screen.findByRole('textbox')).toHaveValue('Acupuncture');
    await click('Read the HAS position');
    expect(await screen.findByText(/1.13 cm lower/)).toBeVisible();
    await click('Home');
    await click('Explore the evidence');
    expect(await screen.findByRole('tab', { name: 'Hypergraph' })).toBeVisible();
    expect(screen.queryByText('Compare drafts')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/acupuncture/);
  });

  it('keeps task entry explicit and resumes the current checklist without revealing comparison', async () => {
    await start();
    await click(/Can acupuncture/);
    expect(screen.getByText('No validated card')).toBeVisible();
    expect(screen.getByText(/France.*R.106.*2025/)).toBeVisible();
    expect(screen.getByText('6 outcomes · 3 reviews')).toBeVisible();
    await click('Review');
    expect(screen.getByRole('tab', { name: 'Review' })).toHaveAttribute('aria-selected', 'true');
    await click(/^Check card wording.*0\/3/);
    await click('Read the benefit on the card');
    expect(screen.getByText(/Pain relief remains uncertain/)).toBeVisible();
    expect(screen.getByText(/Checking a box does not submit/)).toBeVisible();
    await click('Collapse');
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    await click('Home');
    await click('Contribute');
    expect(screen.getByRole('tab', { name: 'Contribute' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await click('Home');
    expect(screen.queryByRole('button', { name: /^Reviews ·/ })).toBeNull();
    await click(/^Resume my checklist .*1\/3.*acupuncture/);
    expect(screen.getByText(/Check card wording.*1\/3/)).toBeVisible();
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes[0]).toBeChecked();
    expect(boxes[1]).toHaveFocus();
    expect(screen.queryByText(/Authorize comparison|AC2|AC9/)).toBeNull();
    await click('My reviews');
    expect(screen.getAllByText('Can acupuncture be recommended?')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Compare drafts' })).toBeVisible();
    await click(/^Resume my checklist/);
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    await click('Home');
    expect(screen.queryByRole('button', { name: /^Resume my checklist|^Reviews ·/ })).toBeNull();
  });

  it('opens the exact finding from Home when searching by ID after another outcome', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'AC4' } });
    await click('Explore the evidence');
    expect(screen.getByRole('combobox', { name: /Outcome/ })).toHaveTextContent('Fatigue');
    await click('Home');
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'ac2' } });
    await click('Explore the evidence');
    expect(screen.getByRole('button', { name: /Zhang.*2019.*AC2/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('finds a named review and opens a new paper separately from the clinical results', async () => {
    const search = await start();
    fireEvent.change(search, { target: { value: 'Jin 2026' } });
    expect(screen.queryByText('Explore the evidence')).toBeNull();
    await click('Acupuncture · Jin et al. (2026)');
    expect(await screen.findByRole('button', { name: 'Find affected cards' })).toBeVisible();
    await click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await click('Home');
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'Zhang 2019' } });
    expect(
      screen.getByRole('button', { name: 'Explore the evidence' }),
    ).toHaveAccessibleDescription(/Zhang.*2019/);
    await click('Explore the evidence');
    expect(await screen.findByRole('button', { name: /Zhang.*2019.*AC2/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await click('Home');
    fireEvent.change(await screen.findByRole('textbox'), {
      target: { value: 'acupuncture fatigue' },
    });
    await click('Explore the evidence');
    expect(await screen.findByRole('combobox', { name: /Outcome/ })).toHaveTextContent('Fatigue');
  });

  it('can clear a miss and pick a suggested question without seeing the answer', async () => {
    const field = await start();
    fireEvent.change(field, { target: { value: 'no-such-reference' } });
    expect(screen.getByText('No results in this demo')).toBeVisible();
    await click('Clear search');
    await click(/Can acupuncture/);
    expect(field).toHaveValue('Acupuncture');
    expect(screen.getByRole('button', { name: 'Read the HAS position' })).toBeVisible();
    expect(screen.queryByText(/1.13 cm lower/)).toBeNull();
  });
});
