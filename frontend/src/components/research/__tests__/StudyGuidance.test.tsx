import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { StudyGuidance as Guidance, type StudyGuideline } from '../StudyGuidance';
import selections from '../studySelections.json';
import guidelines from '../studyGuidelines.json';
import suite from '../studySelectionsSuite.json';
import sources from '../studyGuidelinesSuite.json';
import batch9 from '../studyGuidelinesSuite9.json';
import batch10 from '../studyGuidelinesSuite10.json';
import batch11 from '../studyGuidelinesSuite11.json';
import batch12 from '../studyGuidelinesSuite12.json';
import batch13 from '../studyGuidelinesSuite13.json';
import access from '../guideAccess.json';
import bookshelf from '../niceBookshelf.json';
import { studyFor, studyTopics } from './allStudies';

function StudyGuidance({
  slug,
  compilation,
  entries,
}: {
  slug: string;
  compilation: string;
  entries?: StudyGuideline[];
}) {
  const source = studyTopics().find((s) => s.slug === slug) ?? studyTopics()[0];
  const batch = source.guidance;
  return (
    <Guidance
      slug={slug}
      compilation={compilation}
      batch={entries ? { ...batch, entries } : batch}
    />
  );
}

const locale = vi.hoisted(() => ({ language: 'fr' }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: locale }),
}));
const example: StudyGuideline = {
  slug: 'study',
  source: 'Test society',
  edition: '2021',
  title: 'Source manual',
  url: 'https://example.org/guide#chapter-2',
  locator: 'Chapter 2',
  scope: 'direct',
  statement: { fr: 'Extrait français', en: 'English text' },
  limits: { fr: 'Limite de portée', en: 'Scope limit' },
  checked_on: '2026-12-27',
};
describe('Guidance alongside study results', () => {
  const compilation = selections.outputSha256;
  const added: StudyGuideline[] = [
    ...batch9.entries,
    ...batch10.entries,
    ...batch11.entries,
    ...batch12.entries,
    ...batch13.entries,
  ];
  it.each([
    ['exercise-therapy', 'direct', 16, 'R.31'],
    ['insomnia', 'context', 22, 'R.55'],
    ['obstructive-sleep-apnea-hypopnea-syndrome', 'context', 22, 'R.55'],
    ['anxiety-depression-symptoms', 'context', 14, 'R.27'],
    ['fibromyalgia-impact-questionnaire', 'context', 14, 'R.28'],
    ['six-minute-walk-test', 'direct', 17, 'R.35'],
    ['balneotherapy', 'context', 28, 'R.95'],
    ['low-dose-naltrexone', 'direct', 27, 'R.85'],
    ['gabapentin', 'context', 6, 'Gabapentinoïdes'],
    ['spinal-manipulation', 'direct', 5, 'Techniques manuelles'],
    ['mbr-work-conditioning', 'direct', 5, 'Réadaptation pluridisciplinaire'],
    ['auricular-acupressure', 'context', 7, 'acupression'],
    ['vitamin-d', 'direct', 23, 'suppléments vitaminiques'],
    ['japanese-style-acupuncture', 'context', 23, 'Acupuncture'],
    ['ehp-30-pain-domain', 'context', 9, 'EHP-30'],
    ['erenumab', 'direct', 28, 'tableau 12', 'assessment'],
    ['migraine-treatment-response', 'direct', 28, 'tableau 13', 'assessment'],
    ['acute-migraine-specific-medication-days', 'direct', 28, 'tableau 13', 'assessment'],
    ['atogepant', 'context', 12, 'ELEVATE', 'assessment'],
  ] as const)(
    'keeps the clinical scope and source page for %s',
    (slug, scope, page, section, kind?: 'assessment') => {
      const topic = studyTopics().find((s) => s.slug === slug)!;
      const item = topic.guidance.entries.find((s) => s.slug === slug)!;
      expect(item.locator).toContain(section);
      expect(new URL(item.url).hostname).toBe('www.has-sante.fr');
      expect(new URL(item.url).hash).toBe('#page=' + page);
      for (const language of ['fr', 'en'] as const) {
        locale.language = language;
        const view = render(
          <StudyGuidance slug={slug} compilation={topic.compilation.outputSha256} />,
        );
        expect(item.scope).toBe(scope);
        expect(view.container.querySelector('summary')).toHaveTextContent(
          'studyGuidance.' + (kind ?? scope),
        );
        expect(view.container).toHaveTextContent(item.statement[language]);
        expect(view.container).toHaveTextContent(item.limits[language]);
        expect(view.container.querySelector('a')).toHaveAttribute('href', item.url);
        view.unmount();
      }
      locale.language = 'fr';
    },
  );
  it('separates direct guidance from regulatory, public and context sources', () => {
    expect(added).toHaveLength(20);
    expect(added.filter((it) => it.scope === 'direct').map((it) => it.slug)).toEqual([
      'fecal-microbiota-transplantation',
      'gluten-free-diet',
      'erenumab',
      'migraine-treatment-response',
      'acute-migraine-specific-medication-days',
    ]);
    expect(added.filter((it) => it.scope === 'context')).toHaveLength(15);
    expect(added.filter((it) => it.kind === 'regulatory')).toHaveLength(4);
    expect(added.filter((it) => it.kind === 'assessment')).toHaveLength(4);
    expect(added.find((it) => it.slug === 'occlusal-splints')?.kind).toBe('information');
  });
  it.each(added)(
    'retains the source, scope, limitations and original locator for $slug',
    (item) => {
      const topic = studyTopics().find((it) => it.slug === item.slug)!;
      const digest = studyFor(topic.slug, topic.entity)!.compilation.outputSha256;
      locale.language = 'fr';
      const view = render(<StudyGuidance slug={item.slug} compilation={digest} />);
      const summary = view.container.querySelector('summary')!;
      expect(summary).toHaveTextContent('studyGuidance.' + (item.kind ?? item.scope));
      fireEvent.click(summary);
      expect(view.container.querySelector('a')).toHaveAttribute('href', item.url);
      expect(item.url).toMatch(/^https:\/\//);
      expect(screen.getByText(item.locator)).toBeVisible();
      expect(screen.getByText(item.statement.fr)).toBeVisible();
      expect(screen.getByText(item.limits.fr)).toBeVisible();
      locale.language = 'en';
      view.rerender(<StudyGuidance slug={item.slug} compilation={digest} />);
      expect(screen.getByText(item.statement.en)).toBeVisible();
      expect(screen.getByText(item.limits.en)).toBeVisible();
      view.rerender(<StudyGuidance slug={item.slug} compilation={compilation} />);
      expect(view.container.querySelector('a')).toBeNull();
    },
  );
  it.each(access)('keeps the publisher and identifies the precise PDF for $slug', (item) => {
    const topic = studyTopics().find((study) => study.slug === item.slug)!;
    const digest = studyFor(topic.slug, topic.entity)!.compilation.outputSha256;
    const view = render(<StudyGuidance slug={item.slug} compilation={digest} />);
    const links = Array.from(view.container.querySelectorAll('a'));
    expect(links[0]).toHaveAttribute('href', item.original_url);
    expect(links[1]).toHaveAttribute('href', item.url);
    expect(links[1]).toHaveTextContent('studyGuidance.' + item.access);
    expect(item.url).toMatch(new RegExp('#page=' + item.page + '$'));
    if (item.pmid) {
      expect(links[2]).toHaveTextContent('studyGuidance.abstract');
      expect(links[2]).toHaveAttribute(
        'href',
        'https://pubmed.ncbi.nlm.nih.gov/' + item.pmid + '/',
      );
    } else expect(links).toHaveLength(bookshelf.some((copy) => copy.slug === item.slug) ? 3 : 2);
    view.rerender(
      <StudyGuidance
        slug={item.slug}
        compilation={digest}
        entries={[{ ...example, slug: item.slug, url: item.original_url }]}
      />,
    );
    expect(view.container.querySelectorAll('a')).toHaveLength(1);
  });
  it.each(bookshelf)('keeps the original and opens the exact NICE passage for $slug', (copy) => {
    const topic = studyTopics().find((study) => study.slug === copy.slug)!;
    const digest = studyFor(topic.slug, topic.entity)!.compilation.outputSha256;
    locale.language = 'fr-FR';
    const view = render(<StudyGuidance slug={copy.slug} compilation={digest} />);
    fireEvent.click(view.container.querySelector('summary')!);
    expect(screen.getAllByRole('link')[0]).toHaveAttribute('href', copy.original_url);
    const link = screen.getByRole('link', { name: /NCBI Bookshelf/ });
    expect(link).toHaveAttribute(
      'href',
      `https://www.ncbi.nlm.nih.gov/sites/books/${copy.book}/#${copy.anchor}`,
    );
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveTextContent(copy.label);
    expect(view.container).toHaveTextContent(copy.note.fr);
    expect(view.container.querySelectorAll('time')).toHaveLength(1);
    locale.language = 'en';
    view.rerender(<StudyGuidance slug={copy.slug} compilation={digest} />);
    expect(view.container).toHaveTextContent(copy.note.en);
    const original = {
      ...example,
      slug: copy.slug,
      url: copy.original_url,
      edition: copy.edition,
      locator: copy.original_locator,
    };
    const earlier = { ...original, checked_on: '2026-12-01' };
    view.rerender(<StudyGuidance slug={copy.slug} compilation={digest} entries={[earlier]} />);
    expect(Array.from(view.container.querySelectorAll('time'), (date) => date.dateTime)).toEqual(
      expect.arrayContaining([earlier.checked_on, copy.checked_on]),
    );
    for (const change of [
      { edition: 'other' },
      { locator: 'changed' },
      { url: 'https://example.org/new' },
    ]) {
      view.rerender(
        <StudyGuidance
          slug={copy.slug}
          compilation={digest}
          entries={[{ ...original, ...change }]}
        />,
      );
      expect(screen.queryByText(/NCBI Bookshelf/)).toBeNull();
    }
    view.rerender(<StudyGuidance slug={copy.slug} compilation={'0'.repeat(64)} />);
    expect(screen.queryByText(/NCBI Bookshelf/)).toBeNull();
  });
  it.each(sources.entries)('uses the specific institutional source for $slug', (item) => {
    expect(suite.outputSha256).not.toBe(compilation);
    const view = render(<StudyGuidance slug={item.slug} compilation={suite.outputSha256} />);
    expect(view.container.querySelector('summary')).toHaveTextContent('studyGuidance.' + item.kind);
    expect(view.container.querySelector('a')).toHaveAttribute('href', item.url);
    view.rerender(<StudyGuidance slug={item.slug} compilation={compilation} />);
    expect(view.container.querySelector('a')).toBeNull();
  });
  it('keeps the dated secondary references tied to the exact compilation', () => {
    expect(guidelines.compilationSha256).toBe(compilation);
    expect(guidelines.entries.map((item) => item.slug).sort()).toEqual(
      selections.topics.map((study) => study.slug).sort(),
    );
    for (const item of guidelines.entries) {
      expect(item.checked_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(['context', 'direct']).toContain(item.scope);
      expect(item.url).toMatch(/^https:\/\//);
      for (const text of [
        item.source,
        item.title,
        item.locator,
        item.edition,
        item.statement.fr,
        item.statement.en,
        item.limits.fr,
        item.limits.en,
      ])
        expect(text.trim().length).toBeGreaterThan(0);
    }
    render(<StudyGuidance slug={selections.topics[0].slug} compilation={'a'.repeat(64)} />);
    expect(screen.getByRole('alert')).toHaveTextContent('studyGuidance.unavailable');
    expect(screen.queryByText(guidelines.entries[0].statement.fr)).toBeNull();
  });
  it.each(['direct', 'context'])(
    'distinguishes %s scope and records the later source check',
    (scope) => {
      locale.language = 'fr-FR';
      const { container, rerender } = render(
        <StudyGuidance compilation={compilation} entries={[{ ...example, scope }]} slug="study" />,
      );
      const summary = container.querySelector('summary')!;
      expect(summary).toHaveTextContent('studyGuidance.' + scope);
      expect(summary).toHaveTextContent('Test society');
      expect(summary).toHaveTextContent('2021');
      fireEvent.click(summary);
      expect(screen.getByText('studyGuidance.' + scope + 'Scope')).toBeVisible();
      expect(screen.getByText('Extrait français')).toBeVisible();
      expect(screen.getByText(/Limite de portée/)).toBeVisible();
      expect(screen.getByText('Chapter 2')).toBeVisible();
      expect(screen.getByText('studyGuidance.added')).toBeVisible();
      expect(screen.getByText(example.checked_on)).toHaveAttribute('dateTime', example.checked_on);
      const link = screen.getByRole('link');
      expect(link).toHaveAttribute('href', example.url);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      locale.language = 'en';
      rerender(
        <StudyGuidance compilation={compilation} entries={[{ ...example, scope }]} slug="study" />,
      );
      expect(screen.getByText('English text')).toBeVisible();
      expect(screen.queryByText('Extrait français')).toBeNull();
      rerender(<StudyGuidance compilation={compilation} entries={[example]} slug="unrelated" />);
      expect(screen.queryByText('English text')).toBeNull();
      expect(screen.queryByRole('link')).toBeNull();
    },
  );
  it.each([
    { scope: 'other' },
    { url: 'http://example.org/' },
    { url: 'javascript:alert(1)' },
    { url: 'https://test@example.org/' },
  ])('withholds an invalid reference %s', (invalid) => {
    render(
      <StudyGuidance
        compilation={compilation}
        entries={[{ ...example, ...invalid }]}
        slug="study"
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('studyGuidance.unavailable');
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText('Source manual')).toBeNull();
  });
});
