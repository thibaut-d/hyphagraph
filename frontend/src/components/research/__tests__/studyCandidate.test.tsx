import { createHash, webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../i18n';
import { fixture } from './studyFixture';
import { studyTopics } from './allStudies';
import { studyReading, excerptDigests } from '../studyReading';
import { articleLocation } from '../readingTrail';
import { StudyPanel } from '../StudyPanel';
import { ResearchTopic } from '../ResearchTopic';
import { useStudyReading } from '../useStudyReading';
import fr from '../studyHistory.fr.json';
import en from '../studyHistory.en.json';

vi.unmock('react-i18next');
vi.mock('../../../auth/AuthContext', () => ({
  useAuthContext: () => ({ user: null, loading: false }),
}));
vi.mock('../../../api/entities', () => ({
  getEntity: async () => ({ slug: topic.slug, id: topic.entity }),
}));
vi.mock('../../../api/inferences', () => ({
  getTopicGraph: async () => {
    const { reading } = makeCandidate();
    return {
      ...reading,
      snapshot: 'a'.repeat(64),
      study_rows: reading.relations_by_kind.findings,
    };
  },
}));
beforeEach(() => vi.stubGlobal('crypto', webcrypto));
afterEach(() => vi.unstubAllGlobals());

const topic = studyTopics().find((t) => t.slug === 'pilates')!;
const params = new URLSearchParams();
function makeCandidate() {
  const { reading } = fixture(topic);
  const row = reading.relations_by_kind.findings[0];
  const ref = row.transcription_ref!;
  const candidate = ref.article_candidate!;
  const text = 'Écart −1,26 🔍';
  candidate.excerpt = text;
  candidate.excerpt_sha256 = createHash('sha256').update(JSON.stringify(text)).digest('hex');
  candidate.start = 2;
  candidate.length = Array.from(text).length;
  return { reading, row, ref, candidate };
}
function Reading({
  reading,
  physician,
}: {
  reading: ReturnType<typeof makeCandidate>['reading'];
  physician: boolean;
}) {
  const selection = useStudyReading(topic, reading, params);
  return <StudyPanel selection={selection} physician={physician} />;
}

describe('JATS candidate passages in curated questions', () => {
  it('focuses a direct study anchor after the asynchronous digest check', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    render(
      <I18nextProvider i18n={i18n.cloneInstance({ lng: 'fr' })}>
        <MemoryRouter initialEntries={['/?topic=pilates&catalog=pilates#topic-study']}>
          <ResearchTopic topic={topic.slug} />
        </MemoryRouter>
      </I18nextProvider>,
    );
    // Load the deferred study and verify the excerpt before timing the focus effect.
    const anchor = await waitFor(
      () => {
        const element = document.getElementById('topic-study');
        expect(element).toHaveAttribute('aria-busy', 'false');
        return element;
      },
      { timeout: 5000 },
    );
    await waitFor(() => expect(anchor).toHaveFocus());
  });
  it('requires the digest of the short UTF-8 JSON string, not a match in the transcription', async () => {
    const { reading, row, candidate } = makeCandidate();
    expect(articleLocation(row)).toBeUndefined();
    expect(studyReading(topic, reading, params)).toMatchObject({ stale: true });
    const digests = await excerptDigests(topic, reading);
    expect(digests.get(candidate.excerpt)).toBe(candidate.excerpt_sha256);
    expect(studyReading(topic, reading, params, digests)).toMatchObject({ stale: false });
    candidate.excerpt = 'F'.repeat(candidate.length);
    expect(studyReading(topic, reading, params, digests)).toMatchObject({ stale: true });
    expect(
      studyReading(topic, reading, params, await excerptDigests(topic, reading)),
    ).toMatchObject({ stale: true });
  });
  it('rejects candidate metadata changes, invalid bounds and ambiguity before showing either result', async () => {
    const { reading, ref, candidate, row } = makeCandidate();
    const digests = await excerptDigests(topic, reading);
    const resolve = () => studyReading(topic, reading, params, digests);
    expect(resolve()).toMatchObject({ stale: false });
    for (const mutation of [
      { status: 'confirmed' },
      { label: { malformed: true } },
      { preceding_label: 7 },
      { model: '' },
      { human_reviewed: true },
      { checked_on: '2026-02-31' },
      { context_sha256: 'a'.repeat(64) },
      { excerpt_sha256: 'b'.repeat(64) },
      { document_sha256: 'c'.repeat(64) },
      { start: -1 },
      { start: topic.results[0].contextLength },
      { start: 0.1 },
      { length: candidate.excerpt.length },
      { kind: 'paragraph' },
      { block: 'other' },
      { position: candidate.position + 1 },
      { column: 1 },
      { note_start: 0 },
    ]) {
      ref.article_candidate = Object.assign({}, candidate, mutation);
      expect(resolve(), JSON.stringify(mutation)).toMatchObject({ stale: true });
    }
    ref.article_candidate = candidate;
    for (const mutation of [
      { ambiguous: true },
      { source_revision_id: 'other' },
      { relation_revision_id: 'other' },
      { pmid: '100' },
      { pmcid: 'PMC100' },
      { article: {} },
    ]) {
      row.transcription_ref = Object.assign({}, ref, mutation);
      expect(resolve(), JSON.stringify(mutation)).toMatchObject({ stale: true });
    }
    row.transcription_ref = ref;
    const unpinned = {
      ...topic,
      results: topic.results.map((p) => ({ ...p, anchorOrigin: 'snapshot' as const })),
    };
    expect(studyReading(unpinned, reading, params, digests)).toMatchObject({ stale: true });
    expect(resolve()).toMatchObject({ stale: false });
    ref.article_candidate = null;
    expect(resolve()).toMatchObject({ stale: true, missingPassage: true });
  });
  it.each(['fr', 'en'] as const)(
    'shows pending human verification in both views and history (%s)',
    async (lang) => {
      const { reading, candidate } = makeCandidate();
      const t = i18n.getFixedT(lang);
      const view = (physician: boolean) => (
        <I18nextProvider i18n={i18n.cloneInstance({ lng: lang })}>
          <MemoryRouter>
            <Reading reading={reading} physician={physician} />
          </MemoryRouter>
        </I18nextProvider>
      );
      const { rerender, container } = render(view(true));
      expect(await screen.findAllByText(t('study.anchorNumeric'))).toHaveLength(2);
      expect(container.querySelector('a[href*="PMC12932423/#T2"]')).toBeInTheDocument();
      rerender(view(false));
      expect(screen.getAllByText(t('study.anchorNumeric'))).toHaveLength(2);
      const history = screen.getByText((lang === 'fr' ? fr : en).title).closest('details')!;
      fireEvent.click(history.querySelector('summary')!);
      expect(await within(history).findAllByText(t('study.anchorNumeric'))).toHaveLength(2);
      expect(within(history).getByText(candidate.excerpt)).toBeInTheDocument();
      expect(history).toHaveTextContent(candidate.excerpt_sha256);
      expect(history).toHaveTextContent(candidate.context_sha256);
    },
  );
  it('explains unavailable verification instead of silently accepting a digest', async () => {
    const { reading } = makeCandidate();
    vi.stubGlobal('crypto', {});
    render(
      <I18nextProvider i18n={i18n.cloneInstance({ lng: 'fr' })}>
        <MemoryRouter>
          <Reading reading={reading} physician={false} />
        </MemoryRouter>
      </I18nextProvider>,
    );
    expect(await screen.findByText(/Impossible de vérifier l’empreinte/)).toBeVisible();
    expect(screen.queryByText(topic.answer.fr)).toBeNull();
  });
});
