import { createHash, webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.unmock('react-i18next');
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../i18n';
import { fixture } from './studyFixture';
import { studyTopics } from './allStudies';
import { studyReading, excerptDigests } from '../studyReading';
import { questionLabels } from '../questionLabels';
import { StudyPanel } from '../StudyPanel';
import { useStudyReading } from '../useStudyReading';

beforeEach(() => vi.stubGlobal('crypto', webcrypto));
afterEach(() => vi.unstubAllGlobals());

const base = studyTopics().find((t) => t.slug === 'erenumab')!;
const params = new URLSearchParams();

function pair(samePaper = false) {
  const study = structuredClone(base);
  study.guidance.entries = [];
  const { reading } = fixture(study);
  const rows = reading.relations_by_kind.findings;
  for (const [i, row] of rows.entries()) {
    const pin = study.results[i];
    const excerpt = 'résultat «' + i + '» · β ≤ 4';
    const doi = '10.1000/example';
    const start = 10 + i;
    const abstract = i === 1 && !samePaper;
    const block = abstract ? 'abstract' : 'sec1';
    const pmcid = abstract ? '' : 'PMC1234567';
    const pmid = abstract ? '92' : '91';
    const url = abstract
      ? 'https://pubmed.ncbi.nlm.nih.gov/92/#abstract'
      : 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1234567/#sec1';
    Object.assign(pin, {
      label: { fr: 'Mesure ' + (i + 1), en: 'Measure ' + (i + 1) },
      pmid,
      pmcid,
      block,
      column: null,
      position: 1,
      doi,
      start,
      anchorOrigin: 'publication_passage',
      excerpt: createHash('sha256').update(JSON.stringify(excerpt)).digest('hex'),
    });
    row.transcription_ref = null;
    row.roles[0].entity_id = study.entity;
    row.passage = {
      relation_revision_id: pin.revision,
      source_revision_id: pin.sourceRevision,
      doi,
      start,
      block,
      url,
      excerpt,
      position: pin.position,
      column: pin.column,
      locator: 'Results ' + i,
      document_sha256: pin.document,
      assessment: 'scope',
      note: { fr: 'Mesure ' + i, en: 'Measure ' + i },
    };
  }
  return { study, reading, rows, pin: study.results[0], row: rows[0], passage: rows[0].passage! };
}

function Reader({ study, reading }: ReturnType<typeof pair>) {
  const selection = useStudyReading(study, reading, params);
  return <StudyPanel selection={selection} />;
}

describe('direct publication passages in study questions', () => {
  it('requires both digests, and distinguishes two relations in the same claim', async () => {
    const { study, reading } = pair();
    const [first, second] = study.results;
    expect(first.claim).toBe(second.claim);
    expect(studyReading(study, reading, params)).toMatchObject({ stale: true });
    const hashes = await excerptDigests(study, reading);
    const focus = new URLSearchParams({ claim: second.claim, relation: second.relation });
    expect(studyReading(study, reading, focus, hashes)).toMatchObject({ stale: false, focus: 1 });
  });
  it('never restores a missing direct passage from an import', async () => {
    const { study, reading, row } = pair();
    row.passage = null;
    expect(
      studyReading(study, reading, params, await excerptDigests(study, reading)),
    ).toMatchObject({ stale: true, missingPassage: true });
  });
  it('rejects mismatched documents, coordinates, roles and revisions', async () => {
    const changes: ((p: ReturnType<typeof pair>) => void)[] = [
      ({ passage }) => {
        passage.excerpt += '.';
      },
      ({ passage }) => {
        passage.excerpt = 'x'.repeat(401);
      },
      ({ passage }) => {
        passage.block = 'other';
      },
      ({ passage }) => {
        passage.position++;
      },
      ({ passage }) => {
        passage.start++;
      },
      ({ passage }) => {
        passage.column = 2;
      },
      ({ passage }) => {
        passage.doi += '0';
      },
      ({ passage }) => {
        passage.url = 'https://other.invalid/#sec1';
      },
      ({ passage }) => {
        passage.source_revision_id += '0';
      },
      ({ passage }) => {
        passage.relation_revision_id += '0';
      },
      ({ passage }) => {
        passage.document_sha256 = 'f'.repeat(64);
      },
      ({ pin }) => {
        pin.pmcid = 'PMC1234';
      },
      ({ study }) => {
        study.results[1].pmid = '90';
      },
      ({ study }) => {
        study.results[1].relation = study.results[0].relation;
      },
      ({ row }) => {
        row.roles[0].entity_id += '0';
      },
      ({ row }) => {
        row.roles[0].relation_revision_id += '0';
      },
      ({ row }) => {
        row.source_id += '0';
      },
      ({ rows, row }) => {
        rows.push({ ...row, passage: null });
      },
      ({ row }) => {
        row.transcription_ref =
          fixture(base).reading.relations_by_kind.findings[0].transcription_ref;
      },
      ({ row }) => {
        row.created_with_llm = null;
      },
      ({ reading, pin }) => {
        reading.claim_inferences![0].relation_ids.push(pin.relation);
      },
    ];
    for (const change of changes) {
      const current = pair();
      change(current);
      const { study, reading } = current;
      const selection = studyReading(study, reading, params, await excerptDigests(study, reading));
      expect(selection, String(change)).toMatchObject({ stale: true });
    }
  });
  it.each(['fr', 'en'] as const)(
    'uses the specific measure before the timeframe in %s',
    async (lang) => {
      const { study, reading } = pair();
      const result = studyReading(study, reading, params, await excerptDigests(study, reading));
      if (!result || result.stale) throw new Error('Expected the verified pair');
      expect(questionLabels(result.results, lang, 'Comparator')).toEqual(
        lang === 'fr' ? ['Mesure 1', 'Mesure 2'] : ['Measure 1', 'Measure 2'],
      );
    },
  );

  it.each(['fr', 'en'] as const)(
    'reports mixed directions within a single publication in %s',
    async (lang) => {
      const current = pair(true);
      const claim = current.reading.claim_inferences![0];
      Object.assign(claim, { source_count: 1, supporting_count: 1, contradicting_count: 1 });
      const translation = i18n.cloneInstance({ lng: lang });
      render(
        <I18nextProvider i18n={translation}>
          <MemoryRouter>
            <Reader {...current} />
          </MemoryRouter>
        </I18nextProvider>,
      );
      const message = translation.t('study.singlePublicationDivergence');
      expect(await screen.findAllByText(message)).toHaveLength(1);
      const history = screen
        .getByText(/Deux résultats d’une même publication|Two findings from one publication/)
        .closest('details')!;
      fireEvent.click(history.querySelector('summary')!);
      await waitFor(() => expect(history).toHaveTextContent(message));
    },
  );

  it('renders the original PMC passage and PubMed abstract with their own history', async () => {
    const current = pair();
    const { container } = render(
      <I18nextProvider i18n={i18n.cloneInstance({ lng: 'fr' })}>
        <MemoryRouter>
          <Reader {...current} />
        </MemoryRouter>
      </I18nextProvider>,
    );
    await screen.findByText('Résultats des publications');
    expect(container.querySelectorAll('blockquote')).toHaveLength(2);
    expect(screen.getAllByText(/^Contexte ·/)).toHaveLength(2);
    expect(screen.getByText(/Mesure 1 ·/)).toBeVisible();
    expect(
      screen.getByText('Lire le résumé PubMed', { exact: false }).closest('a'),
    ).toHaveAttribute('href', 'https://pubmed.ncbi.nlm.nih.gov/92/#abstract');
    const history = screen
      .getByText('Deux résultats de deux publications', { exact: false })
      .closest('details')!;
    fireEvent.click(history.querySelector('summary')!);
    await waitFor(() => expect(history.querySelectorAll('blockquote')).toHaveLength(2));
    expect(history).toHaveTextContent('Mesure 2 ·');
    expect(history).toHaveTextContent('Contexte ·');
    expect(history.textContent).not.toMatch(/méta-analyse|transcription/iu);
    for (const { passage } of current.rows) {
      expect(history.textContent).toContain(passage!.excerpt);
      expect(history.textContent).toContain(passage!.source_revision_id);
      expect(history.textContent).toContain(passage!.relation_revision_id);
    }
  });
});
