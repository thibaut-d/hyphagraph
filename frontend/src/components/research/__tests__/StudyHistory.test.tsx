import { describe, expect, it, vi } from 'vitest';

vi.unmock('react-i18next');
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../i18n';
import type { InferenceRead } from '../../../types/inference';
import { StudyHistory } from '../StudyHistory';
import { studyFor, studyTopics } from './allStudies';
import { studyReading, type StudyReading } from '../studyReading';
import publicHistory from '../studyPublicHistory.json';
import selections from '../studySelections.json';
import extra from '../studySelectionsSuite5.json';
import fr from '../studyHistory.fr.json';
import en from '../studyHistory.en.json';

function pair(study: (typeof selections.topics)[number] | (typeof extra.topics)[number]) {
  const rows = study.results.map((pin, index) => ({
    id: pin.relation,
    source_id: pin.source,
    status: 'confirmed',
    direction: pin.direction,
    roles: [{ relation_revision_id: pin.revision }],
    created_at: index ? '' : '2026-12-23T23:51:28Z',
    updated_at: index ? '' : '2026-12-24T11:00:00Z',
    created_with_llm: 'Extraction model',
    evidence_context: { assertion_text: 'Result' },
    notes: 'private note',
    transcription_ref: {
      pmid: pin.pmid,
      pmcid: pin.pmcid,
      line: 1,
      source_revision_id: pin.sourceRevision,
      relation_revision_id: pin.revision,
      article: {
        kind: pin.column ? 'row' : 'paragraph',
        block: pin.block,
        position: pin.position,
        column: pin.column,
        document_sha256: pin.document,
        excerpt_sha256: pin.excerpt,
        start: 0,
        note_start: 0,
        length: 6,
        excerpt: 'Result',
      },
    },
  }));
  const reading = {
    entity_id: study.entity,
    relations_by_kind: { treats: rows },
    claim_inferences: [...new Set(study.results.map((pin) => pin.claim))].map((claim_id) => ({
      claim_id,
      relation_ids: study.results
        .filter((pin) => pin.claim === claim_id)
        .map((pin) => pin.relation),
    })),
  } as unknown as InferenceRead;
  return studyReading(studyFor(study.slug, study.entity)!, reading, new URLSearchParams());
}
function show(selection: StudyReading, lang = 'fr', entry = '/') {
  return render(
    <I18nextProvider i18n={i18n.cloneInstance({ lng: lang })}>
      <MemoryRouter initialEntries={[entry]}>
        <StudyHistory selection={selection} />
      </MemoryRouter>
    </I18nextProvider>,
  );
}
describe('Public study history', () => {
  it('associates the release history with its exact question and compilation', () => {
    // A prepared batch must be deployable before its first confirmed receipt.
    expect(publicHistory.length).toBeGreaterThanOrEqual(22);
    expect(new Set(publicHistory.map((item) => item.slug)).size).toBe(publicHistory.length);
    for (const { slug, compilation, events } of publicHistory) {
      // A merge can move a question to another record without changing its history.
      const study = studyTopics().find((item) => item.slug === slug);
      expect(study?.compilation.outputSha256).toBe(compilation);
      expect(events[0].fields).toContain('first');
      for (const { fields } of events) {
        for (const name of fields) {
          expect(fr.changes).toHaveProperty(name);
          expect(en.changes).toHaveProperty(name);
        }
      }
    }
  });
  it('distinguishes publication, additional guidance and PDF access from revised findings', async () => {
    const study = selections.topics.find((s) => s.slug === 'ankylosing-spondylitis')!;
    const { container } = show(pair(study));
    fireEvent.click(screen.getByText(fr.title));
    expect(await screen.findByText(fr.timeline)).toBeVisible();
    expect(screen.getByText(fr.changes.first)).toBeVisible();
    expect(
      screen.getByText(/Référence ajoutée · Repère de contexte · ASAS–EULAR · 2022/),
    ).toBeVisible();
    expect(screen.getByText(fr.changes.pdf + ' 11')).toBeVisible();
    const revision = screen.getByText(fr.changes.results).closest('li');
    expect(revision).toBeVisible();
    expect(revision).toHaveTextContent(fr.changes.limits);
    expect(revision?.querySelector('time')).toHaveAttribute(
      'datetime',
      '2026-12-30T19:41:49.763+01:00',
    );
    expect(screen.queryByText(fr.sameFindings)).toBeNull();
    expect(container.querySelector('time')).toHaveAttribute(
      'datetime',
      '2026-12-27T17:33:44+01:00',
    );
    expect(container.querySelector('time')).toHaveTextContent('17:33');
    fireEvent.click(screen.getByText(fr.versions));
    expect(screen.getByText(/677018cccfd5ff76/)).toBeVisible();
    expect(screen.getByText(/5479825728f372e9/)).toBeVisible();
  });
  it('keeps the unchanged findings notice when only guidance and PDF access changed', async () => {
    const study = selections.topics.find((s) => s.slug === 'irritable-bowel-syndrome')!;
    show(pair(study));
    fireEvent.click(screen.getByText(fr.title));
    expect(await screen.findByText(fr.sameFindings)).toBeVisible();
    expect(screen.queryByText(fr.changes.results)).toBeNull();
  });
  it('shows the dated NICE access changes for the original edition only', () => {
    const item = publicHistory.find((record) => record.slug === 'axial-spondyloarthritis')!;
    expect(item.events.slice(0, 3)).toMatchObject([
      { fields: ['first', 'withGuide'] },
      { fields: ['pdf'], page: 20, commit: expect.stringMatching(/^94a99ffd/) },
      { fields: ['book'], book: 'NG65 · § 1.5.1', commit: expect.stringMatching(/^a66acb6c/) },
    ]);
  });
  it('does not imply a revision for a single public version', async () => {
    show(pair(extra.topics[0]), 'en');
    fireEvent.click(screen.getByText(en.title));
    expect(await screen.findByText(en.oneVersion)).toBeVisible();
    expect(screen.getByText(en.changes.withGuide, { exact: false })).toBeVisible();
    expect(screen.queryByText(en.sameFindings)).toBeNull();
  });
  it('never applies an older history to an undocumented compilation', async () => {
    const reading = pair(selections.topics[0]);
    if (!reading || reading.stale) throw new Error('Missing fixture');
    const { study } = reading;
    show({
      ...reading,
      study: { ...study, compilation: { ...study.compilation, outputSha256: 'changed' } },
    });
    fireEvent.click(screen.getByText(fr.title));
    expect(await screen.findByText(fr.noHistory)).toBeVisible();
    expect(screen.queryByText(fr.changes.first)).toBeNull();
    expect(screen.getByText(study.limits.fr)).toBeVisible();
  });
  it('preserves the query on both links without sharing work or review parameters', async () => {
    const study = selections.topics[0];
    const { container } = show(pair(study), 'fr', '/?q=fibrom&workNode=private&review=private');
    fireEvent.click(screen.getByText(fr.title));
    await screen.findByText(study.question.fr);
    for (const pin of study.results) {
      const link = container.querySelector('a[href*="relation=' + pin.relation + '"]');
      expect(link).toHaveAttribute(
        'href',
        '/?topic=' + study.slug + '&q=fibrom&claim=' + pin.claim + '&relation=' + pin.relation,
      );
    }
  });
  it('preserves both cautions in the history of the biofeedback reading', async () => {
    const study = extra.topics[0];
    show(pair(study));
    fireEvent.click(screen.getByText(fr.title));
    for (const warning of study.alerts) {
      expect(await screen.findByText(warning.fr)).toBeVisible();
    }
  });
  it('exposes no evidence for a missing or outdated selection', () => {
    const absent = show(null);
    expect(absent.container).toBeEmptyDOMElement();
    absent.unmount();
    show({ stale: true });
    expect(screen.getByRole('status')).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
  });
  it.each(selections.topics)(
    'preserves public sources, provenance and notices for $slug',
    async (study) => {
      const { container } = show(pair(study));
      expect(screen.queryByText(study.question.fr)).toBeNull();
      fireEvent.click(screen.getByText(fr.title));
      expect(await screen.findByText(study.question.fr)).toBeVisible();
      const same = study.results[0].pmid === study.results[1].pmid;
      expect(screen.getByText(same ? fr.shared : fr.separate, { exact: false })).toBeVisible();
      expect(screen.getByText(study.limits.fr)).toBeVisible();
      expect(screen.getByText(/23 décembre 2026.*24 décembre 2026/)).toBeVisible();
      expect(screen.getByText(new RegExp(fr.recorded + ' ' + fr.missing))).toBeVisible();
      expect(screen.getAllByText(/Extraction model/)).toHaveLength(2);
      expect(screen.getByText(/27 décembre 2026.*GPT-6/)).toBeVisible();
      expect(container).not.toHaveTextContent('private note');
      const links = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
      for (const pin of study.results) {
        expect(links).toContain('https://pubmed.ncbi.nlm.nih.gov/' + pin.pmid + '/');
        expect(links).toContain(
          'https://pmc.ncbi.nlm.nih.gov/articles/' + pin.pmcid + '/#' + pin.block,
        );
        expect(links).toContain(
          '/?topic=' + study.slug + '&claim=' + pin.claim + '&relation=' + pin.relation,
        );
      }
      expect(links.includes('https://pubmed.ncbi.nlm.nih.gov/38393296/')).toBe(
        study.slug === 'chronic-low-back-pain',
      );
      expect(links.includes('https://pubmed.ncbi.nlm.nih.gov/42577540/')).toBe(
        study.slug === 'fibromyalgia',
      );
      expect(container.textContent?.includes(fr.direction)).toBe(
        study.slug === 'ankylosing-spondylitis',
      );
      fireEvent.click(screen.getByText(fr.versions));
      expect(screen.getByText(selections.outputSha256)).toBeVisible();
      for (const pin of study.results)
        for (const id of [
          pin.sourceRevision,
          pin.revision,
          pin.document,
          pin.excerpt,
          pin.claim,
          pin.relation,
        ])
          expect(screen.getAllByText(id).some((e) => e.closest('code'))).toBe(true);
    },
  );
  it('explains the scope of the retraction in English', async () => {
    show(pair(selections.topics.find((s) => s.slug === 'chronic-low-back-pain')!), 'en');
    fireEvent.click(screen.getByText(en.title));
    expect(await screen.findByText(en.retraction)).toBeVisible();
    expect(screen.getByText(/April 1, 2024/)).toBeVisible();
    expect(screen.getByText(en.incomplete)).toBeVisible();
    expect(screen.getByText(en.status)).toBeVisible();
  });
});
