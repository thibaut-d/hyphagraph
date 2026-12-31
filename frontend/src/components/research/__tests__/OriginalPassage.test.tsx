import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { RelationRead } from '../../../types/relation';
import { ExtractedFinding } from '../ExtractedFinding';
import { FindingDirection, OriginalPassage } from '../OriginalPassage';
import {
  abstractLocation,
  articleLocation,
  originalPassage,
  transcriptionReference,
} from '../readingTrail';

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr-FR' } }),
}));

const relation = {
  direction: 'supports',
  evidence_context: { assertion_text: 'Extracted claim' },
  roles: [{ relation_revision_id: 'r' }],
  passage: {
    relation_revision_id: 'r',
    assessment: 'conflict',
    block: 'sec',
    note: { fr: 'Commentaire', en: 'Note' },
    url: 'https://example.org/article#sec',
    locator: '§ 2',
    excerpt: 'Original words',
  },
} as unknown as RelationRead;

describe('reading a passage', () => {
  const match = {
    source_revision_id: 's',
    relation_revision_id: 'r',
    pmid: '123',
    abstract_sha256: 'a'.repeat(64),
    paragraph: 2,
    start: 4,
    end: 19,
  };
  const extract = { ...relation, passage: null, abstract_match: match };
  it('distinguishes verbatim abstract matches from checked passages and follows PubMed only', () => {
    render(<OriginalPassage relation={extract} />);
    fireEvent.click(screen.getByText(/abstractMatch.title/));
    expect(screen.getByText('abstractMatch.limit')).toBeVisible();
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      'https://pubmed.ncbi.nlm.nih.gov/123/#abstract:~:text=Extracted%20claim',
    );
    expect(originalPassage(extract)).toBeUndefined();
    expect(abstractLocation({ ...relation, abstract_match: match })).toBeUndefined();
    for (const patch of [{ pmid: '123/?' }, { end: 1 }, { relation_revision_id: 'old' }]) {
      expect(
        abstractLocation({ ...extract, abstract_match: { ...match, ...patch } }),
      ).toBeUndefined();
    }
  });
  it('opens only bound, unambiguous publisher coordinates and separates extracted context', () => {
    const article = {
      kind: 'row' as const,
      block: 't2',
      position: 9,
      column: 4,
      column_label: 'SMD',
      start: 0,
      note_start: 0,
      length: 15,
      excerpt: 'Extracted claim',
      document_sha256: 'a'.repeat(64),
      excerpt_sha256: 'b'.repeat(64),
    };
    const ref = {
      line: 2,
      source_revision_id: 's',
      relation_revision_id: 'r',
      pmid: '123',
      pmcid: 'PMC987',
      article,
    };
    const row = {
      ...relation,
      passage: null,
      transcription_ref: ref,
      scope: { comparator: 'Sham' },
    };
    const inspect = vi.fn();
    const { rerender } = render(<OriginalPassage expanded relation={row} onInspect={inspect} />);
    expect(screen.getByText('SMD')).toBeVisible();
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC987/#t2',
    );
    fireEvent.click(screen.getByText('articleMatch.context'));
    expect(screen.getByText('Sham')).toBeVisible();
    fireEvent.click(screen.getByText('outcomes.audit'));
    expect(inspect).toHaveBeenCalledOnce();
    for (const patch of [
      { relation_revision_id: 'old' },
      { pmcid: null },
      { article: { ...article, block: '../' } },
      { article: { ...article, excerpt: 'Changed excerpt' } },
      { article: { ...article, column: 0 } },
    ])
      expect(articleLocation({ ...row, transcription_ref: { ...ref, ...patch } })).toBeUndefined();
    rerender(
      <OriginalPassage relation={{ ...row, transcription_ref: { ...ref, ambiguous: true } }} />,
    );
    expect(screen.getByText('articleMatch.ambiguous')).toBeVisible();
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC987/',
    );
  });
  it('binds a frozen request to both revisions even without a live graph', () => {
    const article = {
      kind: 'row' as const,
      block: 't2',
      position: 9,
      column: 4,
      start: 0,
      note_start: 0,
      length: 15,
      excerpt: 'Extracted claim',
      document_sha256: 'a'.repeat(64),
      excerpt_sha256: 'b'.repeat(64),
    };
    const row = {
      frozen: { source: 's', relation: 'r' },
      evidence_context: { assertion_text: 'Extracted claim' },
      scope: { timeframe: 'Latest follow-up' },
      transcription_ref: {
        line: 2,
        source_revision_id: 's',
        relation_revision_id: 'r',
        pmid: '123',
        pmcid: 'PMC987',
        article,
      },
    };
    render(<OriginalPassage expanded relation={row} />);
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC987/#t2',
    );
    fireEvent.click(screen.getByText('articleMatch.context'));
    expect(screen.getByText('Latest follow-up')).toBeVisible();
    for (const frozen of [
      { relation: 'old', source: 's' },
      { relation: 'r', source: 'old' },
    ])
      expect(articleLocation({ ...row, frozen })).toBeUndefined();
    const abstract = { ...row, transcription_ref: null, abstract_match: match };
    expect(abstractLocation(abstract)?.pmid).toBe('123');
    expect(
      abstractLocation({ ...abstract, frozen: { relation: 'r', source: 'old' } }),
    ).toBeUndefined();
  });
  it('names an AI-located candidate without quoting it as the source passage', () => {
    const ref = {
      line: 9,
      source_revision_id: 's',
      relation_revision_id: 'r',
      pmid: '123',
      pmcid: 'PMC987',
      article: null,
      article_candidate: {
        kind: 'row', block: 'T1', position: 14, column: null, label: 'League table',
        preceding_label: null, start: 0, length: 4, excerpt: '1.07 (0.74, 1.55)',
        excerpt_sha256: 'a', context_sha256: 'a', document_sha256: 'b',
        status: 'candidate', model: 'GPT', checked_on: '2026-12-27', human_reviewed: false,
      },
    };
    render(<OriginalPassage relation={{ ...relation, passage: null, transcription_ref: ref } as never} />);
    expect(screen.getByText('abstractMatch.transcriptCandidate')).toBeVisible();
    expect(screen.queryByText('abstractMatch.transcriptLimit')).toBeNull();
    expect(screen.queryByText('1.07 (0.74, 1.55)')).toBeNull();
  });
  it('never promotes an import transcription to a publisher quote', () => {
    const ref = {
      line: 2,
      source_revision_id: 's',
      relation_revision_id: 'r',
      pmid: '123',
      pmcid: 'PMC987',
    };
    render(<OriginalPassage relation={{ ...relation, passage: null, transcription_ref: ref }} />);
    expect(screen.getByText('abstractMatch.transcriptLimit')).toBeVisible();
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC987/',
    );
    fireEvent.click(screen.getByText('abstractMatch.transcript'));
    expect(screen.getByText('Extracted claim')).toBeVisible();
    expect(screen.getByText('Extracted claim').tagName).not.toBe('BLOCKQUOTE');
    expect(transcriptionReference({ ...extract, transcription_ref: ref })).toBeUndefined();
    expect(
      transcriptionReference({
        ...relation,
        passage: null,
        transcription_ref: { ...ref, pmcid: 'PMC../' },
      }),
    ).toBeUndefined();
  });
  it('keeps the extraction, interpretation and exact original distinct', () => {
    render(
      <>
        <FindingDirection relation={relation} />
        <ExtractedFinding expanded relation={relation} />
      </>,
    );
    expect(screen.getByText('passage.conflict')).toBeVisible();
    expect(screen.getByText('Commentaire')).toBeVisible();
    expect(screen.getByText('Extracted claim')).toBeVisible();
    fireEvent.click(screen.getByText(/§ 2/));
    expect(screen.getByText('Original words')).toBeVisible();
    expect(screen.getByRole('link')).toHaveAttribute('href', relation.passage!.url);
  });

  it('never promotes stale or unsafe locators to original text', () => {
    render(<ExtractedFinding expanded relation={{ ...relation, roles: [] }} />);
    expect(screen.getByText('passage.missing')).toBeVisible();
    expect(screen.queryByText('Original words')).toBeNull();
    for (const url of ['javascript:x#sec', 'https://example.org/article#other']) {
      expect(
        originalPassage({ ...relation, passage: { ...relation.passage!, url } }),
      ).toBeUndefined();
    }
  });
});
