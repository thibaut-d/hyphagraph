import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../i18n';
import { getInferenceForEntity } from '../../../api/inferences';
import { ResearchTopic } from '../ResearchTopic';
import { StudyPanel } from '../StudyPanel';
import * as readings from '../studyReading';
import fr from '../studyHistory.fr.json';
import en from '../studyHistory.en.json';
import { studyTopics } from './allStudies';
import { physicianExplanation } from '../physicianReading';
import { fixture } from './studyFixture';

vi.unmock('react-i18next');
vi.mock('../../../auth/AuthContext', () => ({
  useAuthContext: () => ({ user: null, loading: false }),
}));
vi.mock('../../../api/entities', () => ({
  getEntity: async () => ({ slug: topic.slug, id: topic.entity }),
}));
vi.mock('../../../api/inferences', () => ({ getInferenceForEntity: vi.fn() }));
vi.mock('../../../api/explanations', () => ({
  getExplanation: vi.fn().mockRejectedValue(new Error('Unavailable explanation')),
}));
vi.mock('../../../api/physicianExamples', () => ({
  listTopicCards: async () => [],
  listPhysicianExamples: async () => [],
}));

const topic = studyTopics().find((s) => s.slug === 'fibromyalgia')!;
const consultationTitle = physicianExplanation(topic.slug)!.question;
function Location() {
  return <output data-testid="query">{useLocation().search}</output>;
}
function open(lang: 'fr' | 'en', extra = '', stale = false) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  const { reading, rows } = fixture(topic);
  if (stale) rows[0].transcription_ref.relation_revision_id = 'different';
  vi.mocked(getInferenceForEntity).mockResolvedValueOnce(reading);
  render(
    <I18nextProvider i18n={i18n.cloneInstance({ lng: lang })}>
      <MemoryRouter
        initialEntries={['/?mode=physician&topic=fibromyalgia&q=acupuncture&catalog=fibro' + extra]}
      >
        <ResearchTopic topic={topic.slug} />
        <Location />
      </MemoryRouter>
    </I18nextProvider>,
  );
}
afterEach(() => vi.unstubAllGlobals());
describe('From a physician question to the evidence graph', () => {
  it('keeps a practice card as the return destination after switching to research', async () => {
    open('fr', '&area=fibromyalgia&goal=practice&facet=fibromyalgia-exercise-strength&first=need');
    await screen.findByText(consultationTitle.fr.replace(/\s+/g, ' '));
    const back = () => screen.getByRole('link', { name: 'Retour à mon parcours' });
    const destination = back().getAttribute('href');
    expect(destination).toContain('mode=physician');
    fireEvent.click(screen.getAllByRole('tab')[1]);
    expect(screen.getByTestId('query')).not.toHaveTextContent('mode=physician');
    expect(back()).toHaveAttribute('href', destination);
  });

  it.each(['fr', 'en'] as const)(
    'returns to the same selection from a physician question and its graph detail (%s)',
    async (lang) => {
      const filters = '&area=pain&goal=treatment&first=need&facet=effect';
      open(lang, filters + '&resume=private');
      expect(await screen.findByText(consultationTitle[lang].replace(/\s+/g, ' '))).toBeVisible();
      const name = lang === 'fr' ? 'Retour à mon parcours' : 'Back to my selection';
      const back = () => screen.getByRole('link', { name });
      const home = '/?q=acupuncture' + filters + '&catalog=fibro';
      expect(back()).toHaveAttribute('href', home + '&mode=physician');
      fireEvent.click(screen.getAllByRole('tab')[1]);
      expect(back()).toHaveAttribute('href', home);
      expect(screen.getByTestId('query')).not.toHaveTextContent('private');
      const link = document.querySelector<HTMLAnchorElement>('a[href*="claim="]')!;
      const target = new URL(link.href);
      expect(target.searchParams.get('first')).toBe('need');
      expect(target.searchParams.get('facet')).toBe('effect');
      fireEvent.click(link);
      await waitFor(() => expect(screen.getByTestId('query')).toHaveTextContent('claim='));
      expect(back()).toHaveAttribute('href', home);
      fireEvent.click(back());
      expect(screen.getByTestId('query').textContent).toBe(home.slice(1));
    },
  );
  it('does not expose a review link or load a physician selection in a review context', async () => {
    open('en', '&goal=treatment&fromReview=private');
    expect(await screen.findByRole('tab', { name: 'Researcher' })).toBeVisible();
    expect(screen.queryByText(topic.question.en)).toBeNull();
    expect(document.querySelector('a[href*="private"]')).toBeNull();
    expect(screen.getByRole('link', { name: 'Back to my selection' })).toHaveAttribute(
      'href',
      '/?q=acupuncture&goal=treatment&catalog=fibro&mode=physician',
    );
  });
  it.each(['fr', 'en'] as const)(
    'reports an unavailable batch without replacing the question with other findings (%s)',
    async (lang) => {
      const failure = vi
        .spyOn(readings, 'loadStudy')
        .mockRejectedValueOnce(new Error('Unavailable batch'));
      try {
        open(lang);
        const translate = i18n.getFixedT(lang);
        expect(await screen.findByText(translate('study.loadError'))).toBeVisible();
        expect(screen.getByRole('button', { name: translate('study.reload') })).toBeVisible();
        expect(screen.queryByText(topic.question[lang])).toBeNull();
        expect(screen.getByTestId('query')).toHaveTextContent('catalog=fibro');
      } finally {
        failure.mockRestore();
      }
    },
  );
  it.each(['fr', 'en'] as const)(
    'keeps the conflicting review visible once in the note and once in the history (%s)',
    async (lang) => {
      const study = studyTopics().find((s) => s.slug === 'pain-response')!;
      const { container } = render(
        <I18nextProvider i18n={i18n.cloneInstance({ lng: lang })}>
          <MemoryRouter>
            <StudyPanel selection={fixture(study).resolve()} />
          </MemoryRouter>
        </I18nextProvider>,
      );
      const caution = study.limits[lang];
      expect(caution).toContain('32364348');
      expect(screen.getAllByText(caution)).toHaveLength(1);
      expect(container.querySelector('a[href*="32364348"]')).toBeNull();
      expect(
        screen.getByText(
          lang === 'fr' ? /Fiche d’information de contexte/ : /Background information sheet/,
        ),
      ).toBeInTheDocument();
      const history = screen.getByText((lang === 'fr' ? fr : en).title).closest('details')!;
      fireEvent.click(history.querySelector('summary')!);
      expect(await within(history).findByText(caution)).toBeVisible();
      expect(screen.getAllByText(caution)).toHaveLength(2);
    },
  );
  it.each(['fr', 'en'] as const)(
    'distinguishes the NICE contextual reference from direct guidance (%s)',
    (lang) => {
      const study = studyTopics().find((s) => s.slug === 'comt-rs4680')!;
      render(
        <I18nextProvider i18n={i18n.cloneInstance({ lng: lang })}>
          <MemoryRouter>
            <StudyPanel selection={fixture(study).resolve()} />
          </MemoryRouter>
        </I18nextProvider>,
      );
      const reference = screen.getByText(
        lang === 'fr' ? /Repère de contexte/ : /Contextual reference/,
      );
      fireEvent.click(reference);
      expect(screen.getByText('CG61 · p. 12 · 1.1.1.4')).toBeVisible();
      expect(reference.closest('details')!.querySelector('a')!.href).toMatch(/#page=12$/);
    },
  );
  it.each(['fr', 'en'] as const)(
    'keeps the question, both exact findings and the chosen source (%s)',
    async (lang) => {
      open(lang);
      const question = topic.question[lang];
      expect(await screen.findByText(consultationTitle[lang].replace(/\s+/g, ' '))).toBeVisible();
      const [doctor, research] = screen.getAllByRole('tab');
      fireEvent.click(research);
      const graph = screen.getByRole('region', {
        name: lang === 'fr' ? 'Graphe de la question' : 'Question graph',
      });
      expect(within(graph).getByText(question)).toBeVisible();
      expect(screen.getByTestId('query')).toHaveTextContent(
        '?topic=fibromyalgia&q=acupuncture&catalog=fibro&view=question',
      );
      for (const pin of topic.results) {
        const node = within(graph).getByRole('button', { name: new RegExp(pin.pmid) });
        expect(node).toHaveTextContent(pin.timeframe[lang]);
        fireEvent.click(node);
        const card = document.getElementById('finding-' + pin.relation)!;
        expect(card.querySelector('details')).toHaveAttribute('open');
        expect(card.querySelector('a[href*="claim="]')?.getAttribute('href')).toContain(
          'claim=' + pin.claim + '&relation=' + pin.relation,
        );
        await waitFor(() => expect(card).toHaveFocus());
      }
      fireEvent.click(screen.getByRole('tab', { name: doctor.textContent! }));
      expect(screen.getByText(consultationTitle[lang].replace(/\s+/g, ' '))).toBeVisible();
      fireEvent.click(screen.getAllByRole('tab')[1]);
      expect(screen.getByRole('button', { name: /31534469/ })).toHaveAttribute(
        'aria-current',
        'true',
      );
      expect(sessionStorage.getItem('hyphagraph:research:' + topic.entity)).toBeNull();
    },
  );
  it('does not project outdated relations even with a deep link', async () => {
    open('fr', '&view=question', true);
    await screen.findByText(/La lecture IA est suspendue/);
    fireEvent.click(screen.getByRole('tab', { name: 'Chercheur' }));
    expect(screen.queryByText('Graphe de la question')).toBeNull();
    expect(screen.getByText(/La lecture IA est suspendue/)).toBeVisible();
  });
  it('preserves an existing graph node instead of replacing it with the question', async () => {
    open('en', '&view=graph&node=previous');
    fireEvent.click(await screen.findByRole('tab', { name: 'Researcher' }));
    expect(screen.getByTestId('query')).toHaveTextContent('&view=graph&node=previous');
    expect(document.getElementById('question-graph')).toBeNull();
  });
});
