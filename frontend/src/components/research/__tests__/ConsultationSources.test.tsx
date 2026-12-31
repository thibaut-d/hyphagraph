import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ConsultationSources, type ConsultationSource } from '../ConsultationSources';
import readings from '../consultationReadings.json';
import registry from '../consultationPdfChecks.json';
import { checkedPdfPassage } from '../consultationPdfChecks';

const documents = readings.filter((item) => item.status === 'document');
const sources: ConsultationSource[] = documents.flatMap((item) => item.sources);

describe('Source passages for consultation questions', () => {
  it.each(['fr', 'en'] as const)('separates the later PDF check from extraction in %s', (lang) => {
    const fr = lang === 'fr';
    const expected = new Set(['R.5', 'R.6', 'R.11', 'R.28', 'R.103', 'R.104']);
    const { container } = render(
      <>
        {documents.map((item) => (
          <ConsultationSources key={item.id} sources={item.sources} lang={lang} />
        ))}
      </>,
    );
    const checks = container.querySelectorAll('time[datetime="2026-12-28"]');
    expect(checks).toHaveLength(4);
    for (const date of Array.from(checks)) {
      expect(date).not.toBeVisible();
      const details = date.closest('details')!;
      fireEvent.click(details.querySelector('summary')!);
      expect(date).toBeVisible();
      expect(date).toHaveTextContent(fr ? '28 décembre 2026' : 'December 28, 2026');
      expect(details).toHaveTextContent(fr ? 'Vérification automatique' : 'Automated check');
      expect(details).toHaveTextContent(fr ? 'non renseignée' : 'does not specify');
      expect(details).toHaveTextContent(fr ? 'fin exclue' : 'end excluded');
      expect(details).toHaveTextContent('pypdf 6.5.0');
      expect(within(details).getAllByText(registry.pdfSha256)).toHaveLength(1);
      for (const row of within(details).getAllByRole('listitem')) {
        const [label] = row.textContent!.split(' · ');
        expect(expected.delete(label)).toBe(true);
        const pin = registry.passages.find((p) => p.locator === label)!;
        expect(row).toHaveTextContent(`p. ${pin.page} · ${pin.start}–${pin.end}`);
        expect(details).toHaveTextContent(pin.relation_revision_id);
        expect(details).toHaveTextContent(pin.span_sha256);
      }
    }
    expect(expected.size).toBe(0);
    expect(screen.getAllByText(registry.pdfSha256)).toHaveLength(4);
  });

  it('only binds exact archived references, including when a second passage differs', () => {
    const [first, other] = documents.find((item) => item.id === 'consultation-08')!.sources;
    expect(sources.filter((s) => checkedPdfPassage(s, registry))).toHaveLength(6);
    for (const field of Object.keys(first)) {
      expect(
        checkedPdfPassage({ ...first, [field]: other.relation_id }, registry),
        field,
      ).toBeUndefined();
    }
    const repeated = [...registry.passages, registry.passages[0]];
    expect(checkedPdfPassage(first, { ...registry, passages: repeated })).toBeUndefined();
    const changed = { ...other, span_sha256: first.span_sha256 };
    render(<ConsultationSources sources={[first, changed]} lang="fr" />);
    fireEvent.click(screen.getByText('Historique technique'));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('listitem')).toHaveTextContent('R.5 · p. 8 · 2031–2316');
    expect(screen.getByText(other.relation_revision_id)).toBeVisible();
  });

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
