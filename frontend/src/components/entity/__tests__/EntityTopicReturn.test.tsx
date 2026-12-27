import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { EntityPageHeader } from '../EntityPageHeader';
import { topicQuery } from '../../research/topicNavigation';

function openConcept(state?: unknown) {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/entities/pain', state }]}>
      <EntityPageHeader entityRef="pain" entityLabel="Pain" title="Pain" activeTab="overview" />
    </MemoryRouter>,
  );
}

describe('Returning from a concept to the researcher reading', () => {
  it('carries the public filters across all four tabs and excludes unrelated actions', () => {
    const query = topicQuery('pain', new URLSearchParams({
      topic: 'uuid', q: 'a & b', catalog: 'TMD', context: 'sleep', opposed: '1', prepare: 'private', work: '1',
    }));
    expect(query).toBe('topic=pain&q=a+%26+b&catalog=TMD&context=sleep&opposed=1');
    openConcept({ researchTopic: query + '&review=other' });
    for (const name of ['Synthesis', 'Disagreements', 'Evidence', 'Overview']) {
      fireEvent.click(screen.getByRole('tab', { name }));
      expect(screen.getByRole('link', { name: 'Back to exploration' })).toHaveAttribute(
        'href', '/?' + query,
      );
    }
  });

  it.each([undefined, { researchTopic: 'topic=other' }, { researchTopic: 4 }])(
    'does not invent a return destination for %j',
    (state) => {
      openConcept(state);
      expect(screen.queryByRole('link', { name: 'Back to exploration' })).toBeNull();
    },
  );
});
