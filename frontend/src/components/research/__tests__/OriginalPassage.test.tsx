import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { RelationRead } from '../../../types/relation';
import { ExtractedFinding } from '../ExtractedFinding';
import { FindingDirection } from '../OriginalPassage';
import { originalPassage } from '../readingTrail';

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
