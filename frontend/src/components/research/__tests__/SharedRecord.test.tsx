import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../i18n';
import { getInferenceForEntity } from '../../../api/inferences';
import { ResearchTopic } from '../ResearchTopic';
import { studySubject } from '../studySubject';
import { studyTopics } from './allStudies';
import { fixture } from './studyFixture';

vi.unmock('react-i18next');
vi.mock('../../../auth/AuthContext', () => ({
  useAuthContext: () => ({ user: null, loading: false }),
}));
// The server sends the merged record's former address to the record that was kept.
vi.mock('../../../api/entities', () => ({
  getEntity: async () => ({ slug: 'ibs-d', id: '77ff2f84-5b43-4cba-80eb-4a44b3c6b0d4' }),
}));
vi.mock('../../../api/inferences', () => ({ getInferenceForEntity: vi.fn() }));
vi.mock('../../../api/explanations', () => ({
  getExplanation: vi.fn().mockRejectedValue(new Error('Unavailable explanation')),
}));
vi.mock('../../../api/physicianExamples', () => ({
  listTopicCards: async () => [],
  listPhysicianExamples: async () => [],
}));

const pair = ['ibs-d', 'diarrhea-predominant-irritable-bowel-syndrome'].map(
  (slug) => studyTopics().find((s) => s.slug === slug)!,
);
afterEach(() => vi.unstubAllGlobals());

describe('Two questions about the same record', () => {
  it.each([
    ['ibs-d', 0],
    ['diarrhea-predominant-irritable-bowel-syndrome', 1],
    ['77ff2f84-5b43-4cba-80eb-4a44b3c6b0d4', 0],
  ] as const)('shows at %s its own question only', async (address, index) => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.mocked(getInferenceForEntity).mockResolvedValueOnce(fixture(pair[index]).reading);
    render(
      <I18nextProvider i18n={i18n.cloneInstance({ lng: 'en' })}>
        <MemoryRouter initialEntries={['/?mode=physician&topic=' + address]}>
          <ResearchTopic topic={address} />
        </MemoryRouter>
      </I18nextProvider>,
    );
    const title = (i: number) => studySubject(pair[i].slug, 'en')!;
    expect(title(0)).not.toBe(title(1));
    expect((await screen.findAllByText(title(index))).length).toBeGreaterThan(0);
    expect(screen.queryByText(title(1 - index))).toBeNull();
  });
});
