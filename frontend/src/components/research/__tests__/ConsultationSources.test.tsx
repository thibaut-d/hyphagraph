import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ConsultationSources, type ConsultationSource } from '../ConsultationSources';
import readings from '../consultationReadings.json';

const documents = readings.filter((item) => item.status === 'document');
const sources: ConsultationSource[] = documents.flatMap((item) => item.sources);

describe('Source passages for consultation questions', () => {
  it.each(['fr', 'en'] as const)(
    'retains the recorded passages, grading and origin in %s',
    (lang) => {
      const fr = lang === 'fr';
      const { container } = render(
        <>
          {documents.map((item) => (
            <ConsultationSources key={item.id} sources={item.sources} lang={lang} />
          ))}
        </>,
      );
      const sections = screen.getAllByRole('region', {
        name: fr ? 'Sources et passages' : 'Sources and passages',
      });
      expect(sections.length).toBe(documents.length);
      const links = Array.from(container.querySelectorAll('a'));
      expect(links.length).toBe(sources.length);
      expect(links.length).toBeGreaterThan(0);
      links.forEach((link, index) => {
        const source = sources[index];
        expect(link).toHaveAttribute('href', source.url);
        expect(link).toHaveAttribute('target', '_blank');
        expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        expect(link).toHaveAccessibleName(expect.stringContaining(source.locator));
        const page = source.url.match(/#page=(\d+)$/)?.[1];
        expect(link).toHaveTextContent(
          page ? (fr ? 'Ouvrir le PDF' : 'Open PDF') : fr ? 'Ouvrir le document' : 'Open document',
        );
        if (page) expect(link).toHaveTextContent('p. ' + page);
        const article = link.closest('article')!;
        expect(article.querySelector('h4')?.textContent).toBe(source.title);
        expect(article).toHaveTextContent(source.issuer);
        expect(article).toHaveTextContent((fr ? 'Édition ' : 'Edition ') + source.edition);
        expect(article.querySelector('[lang="fr"]')?.textContent).toBe(source.scope);
        if (source.grade) expect(link.parentElement).toHaveTextContent(source.grade);
        else
          expect(link.parentElement).not.toHaveTextContent(
            fr ? 'Niveau indiqué' : 'Reported grade',
          );
      });
    },
  );

  it.each(['fr', 'en'] as const)(
    'reveals each relation and its recording date only on request (%s)',
    (lang) => {
      const fr = lang === 'fr';
      const question = documents.find((item) => item.id === 'consultation-08')!;
      const { container } = render(<ConsultationSources sources={question.sources} lang={lang} />);
      const article = screen.getByRole('article');
      const summary = within(article).getByText(fr ? 'Historique technique' : 'Technical history');
      const details = summary.closest('details')!;
      expect(details.open).toBe(false);
      expect(screen.getByText(question.sources[0].source_id)).not.toBeVisible();
      fireEvent.click(summary);
      expect(details.open).toBe(true);
      expect(screen.getByText(question.sources[0].source_id)).toBeVisible();
      expect(details).toHaveTextContent(
        fr
          ? 'Révision de la source non renseignée dans l’archive.'
          : 'The archive does not specify the source revision.',
      );
      expect(
        screen.getAllByText(fr ? 'Relation enregistrée le' : 'Relation recorded on'),
      ).toHaveLength(question.sources.length);
      const dates = container.querySelectorAll('time');
      question.sources.forEach((item, index) => {
        expect(dates[index]).toHaveAttribute('datetime', item.recorded);
        expect(dates[index]).toHaveTextContent('UTC');
        for (const value of [
          item.relation_id,
          item.relation_revision_id,
          item.digest,
          item.span_sha256,
        ]) {
          expect(within(details).getByText(value)).toBeVisible();
        }
      });
      fireEvent.click(summary);
      expect(details.open).toBe(false);
    },
  );

  it('distinguishes documents from the same issuer and keeps each locator under its title', () => {
    const question = documents.find((item) => item.id === 'consultation-07')!;
    render(<ConsultationSources sources={question.sources} lang="fr" />);
    const articles = screen.getAllByRole('article');
    expect(articles).toHaveLength(2);
    expect(within(articles[0]).getAllByRole('link')).toHaveLength(1);
    expect(within(articles[1]).getAllByRole('link')).toHaveLength(2);
    expect(articles[0]).not.toHaveTextContent(question.sources[1].source_id);
  });

  it('does not invent a date or conceal a recorded source revision', () => {
    const source = { ...sources[0], source_revision_id: 'known-revision', recorded: 'invalid' };
    const { container } = render(<ConsultationSources sources={[source]} lang="en" />);
    fireEvent.click(screen.getByText('Technical history'));
    expect(screen.getByText('known-revision')).toBeVisible();
    expect(screen.getByText('Recording date unavailable')).toBeVisible();
    expect(container.querySelector('time')).toBeNull();
  });

  it.each([
    'javascript:alert(1)',
    'https://name:secret@example.com/',
    'https://example.com/doc.pdf#page=3',
  ])('keeps the document visible without linking an unsafe or mismatched target (%s)', (url) => {
    const page = sources.find((s) => s.locator === 'p. 2')!;
    render(<ConsultationSources sources={[{ ...page, url }]} lang="fr" />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('Lien indisponible · p. 2')).toBeVisible();
  });
});
