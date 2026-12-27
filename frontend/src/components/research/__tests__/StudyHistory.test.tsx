import { describe, expect, it, vi } from 'vitest';

vi.unmock('react-i18next');
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../i18n';
import type { InferenceRead } from '../../../types/inference';
import { StudyHistory } from '../StudyHistory';
import { studyReading, type StudyReading } from '../studyReading';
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
  return studyReading(study.slug, reading, new URLSearchParams());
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
