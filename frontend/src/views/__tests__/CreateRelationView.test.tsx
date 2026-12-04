/**
 * Tests for CreateRelationView component.
 *
 * Tests dynamic role management and relation creation flow.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router';
import { CreateRelationView } from '../CreateRelationView';
import { NotificationProvider } from '../../notifications/NotificationContext';
import type { EntityRead } from '../../types/entity';
import type { SourceRead } from '../../types/source';

const mockNavigate = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, defaultValueOrOptions?: string | { defaultValue?: string }) => {
      if (typeof defaultValueOrOptions === 'string') {
        return defaultValueOrOptions;
      }
      return defaultValueOrOptions?.defaultValue || key;
    },
  }),
  initReactI18next: { type: '3rdParty', init: () => {} },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useSearchParams: () => [mockSearchParams, vi.fn()],
  };
});

// Mock the API modules
vi.mock('../../api/entities', () => ({
  listEntities: vi.fn(),
}));

vi.mock('../../api/sources', () => ({
  listSources: vi.fn(),
}));

vi.mock('../../api/relations', () => ({
  createRelation: vi.fn(),
}));

import { listEntities } from '../../api/entities';
import { listSources } from '../../api/sources';
import { createRelation } from '../../api/relations';

const renderWithProviders = () =>
  render(
    <NotificationProvider>
      <BrowserRouter>
        <CreateRelationView />
      </BrowserRouter>
    </NotificationProvider>
  );

describe('CreateRelationView', () => {
  const mockEntities: EntityRead[] = [
    {
      id: 'entity-1',
      slug: 'aspirin',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      status: 'confirmed',
    },
    {
      id: 'entity-2',
      slug: 'headache',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      status: 'confirmed',
    },
  ];

  const mockSources: SourceRead[] = [
    {
      id: 'source-1',
      kind: 'study',
      title: 'Study on Aspirin',
      url: 'https://example.com/source-1',
      trust_level: 0.9,
      created_at: new Date().toISOString(),
      status: 'confirmed',
    },
    {
      id: 'source-2',
      kind: 'article',
      title: 'Medical Article',
      url: 'https://example.com/source-2',
      trust_level: 0.8,
      created_at: new Date().toISOString(),
      status: 'confirmed',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockReset();
    mockSearchParams = new URLSearchParams();
    (listEntities as any).mockResolvedValue(mockEntities);
    (listSources as any).mockResolvedValue({
      items: mockSources,
      total: mockSources.length,
      limit: 50,
      offset: 0,
    });
  });

  describe('Loading state', () => {
    it('shows loading spinner while fetching data', async () => {
      (listEntities as any).mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve(mockEntities), 100))
      );
      (listSources as any).mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({
          items: mockSources,
          total: mockSources.length,
          limit: 50,
          offset: 0,
        }), 100))
      );

      renderWithProviders();

      expect(screen.getByRole('progressbar')).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });
    });

    it('loads entities and sources on mount', async () => {
      renderWithProviders();

      await waitFor(() => {
        expect(listEntities).toHaveBeenCalled();
        expect(listSources).toHaveBeenCalled();
      });
    });
  });

  describe('Form rendering', () => {
    it('renders all relation fields', async () => {
      renderWithProviders();

      await waitFor(() => {
        expect(screen.getByLabelText(/source/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/relation kind/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/direction/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/confidence/i)).toBeInTheDocument();
      });
    });

    it('renders create button', async () => {
      renderWithProviders();

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /create/i })).toBeInTheDocument();
      });
    });

    it('renders add role button', async () => {
      renderWithProviders();

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /add role/i })).toBeInTheDocument();
      });
    });

    it('has default confidence of 0.5', async () => {
      renderWithProviders();

      await waitFor(() => {
        const confidenceInput = screen.getByLabelText(/confidence/i) as HTMLInputElement;
        expect(confidenceInput.value).toBe('0.5');
      });
    });
  });

  describe('Source selection', () => {
    it('populates source dropdown with loaded sources', async () => {
      renderWithProviders();

      await waitFor(() => {
        const sourceSelect = screen.getByLabelText(/source/i);
        fireEvent.mouseDown(sourceSelect);
      });

      await waitFor(() => {
        expect(screen.getByText('Study on Aspirin')).toBeInTheDocument();
        expect(screen.getByText('Medical Article')).toBeInTheDocument();
      });
    });

    it('allows selecting a source', async () => {
      renderWithProviders();

      await waitFor(() => {
        const sourceSelect = screen.getByLabelText(/source/i);
        fireEvent.mouseDown(sourceSelect);
      });

      await waitFor(() => {
        fireEvent.click(screen.getByText('Study on Aspirin'));
      });

      // Verify that the selected text is displayed
      await waitFor(() => {
        expect(screen.getAllByText('Study on Aspirin').length).toBeGreaterThan(0);
      });
    });
  });

  describe('Role management', () => {
    it('adds a new role when add role button clicked', async () => {
      renderWithProviders();

      await waitFor(() => {
        expect(screen.queryByLabelText(/entity/i)).not.toBeInTheDocument();
      });

      const addRoleButton = screen.getByRole('button', { name: /add role/i });
      fireEvent.click(addRoleButton);

      await waitFor(() => {
        expect(screen.getByLabelText(/entity/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/^role/i)).toBeInTheDocument();
      });
    });

    it('adds multiple roles', async () => {
      renderWithProviders();

      await waitFor(() => {
        const addRoleButton = screen.getByRole('button', { name: /add role/i });
        fireEvent.click(addRoleButton);
        fireEvent.click(addRoleButton);
      });

      await waitFor(() => {
        const entityInputs = screen.getAllByLabelText(/entity/i);
        expect(entityInputs).toHaveLength(2);
      });
    });

    it('removes a role when delete button clicked', async () => {
      renderWithProviders();

      await waitFor(() => {
        const addRoleButton = screen.getByRole('button', { name: /add role/i });
        fireEvent.click(addRoleButton);
        fireEvent.click(addRoleButton);
      });

      await waitFor(() => {
        const deleteButtons = screen.getAllByRole('button');
        const roleDeleteButtons = deleteButtons.filter(
          (btn) => btn.querySelector('[data-testid="DeleteIcon"]')
        );
        expect(roleDeleteButtons.length).toBe(2);
      });

      const deleteButtons = screen.getAllByRole('button');
      const roleDeleteButtons = deleteButtons.filter(
        (btn) => btn.querySelector('[data-testid="DeleteIcon"]')
      );
      fireEvent.click(roleDeleteButtons[0]);

      await waitFor(() => {
        const entityInputs = screen.getAllByLabelText(/entity/i);
        expect(entityInputs).toHaveLength(1);
      });
    });

    it('populates entity dropdown in role', async () => {
      renderWithProviders();

      await waitFor(() => {
        const addRoleButton = screen.getByRole('button', { name: /add role/i });
        fireEvent.click(addRoleButton);
      });

      await waitFor(() => {
        const entitySelect = screen.getByLabelText(/entity/i);
        fireEvent.mouseDown(entitySelect);
      });

      await waitFor(() => {
        expect(screen.getByText('aspirin')).toBeInTheDocument();
        expect(screen.getByText('headache')).toBeInTheDocument();
      });
    });

    it('updates role entity', async () => {
      renderWithProviders();

      await waitFor(() => {
        const addRoleButton = screen.getByRole('button', { name: /add role/i });
        fireEvent.click(addRoleButton);
      });

      await waitFor(() => {
        const entitySelect = screen.getByLabelText(/entity/i);
        fireEvent.mouseDown(entitySelect);
      });

      await waitFor(() => {
        fireEvent.click(screen.getByText('aspirin'));
      });

      // Verify that the selected text is displayed
      await waitFor(() => {
        expect(screen.getAllByText('aspirin').length).toBeGreaterThan(0);
      });
    });

    it('updates role type', async () => {
      renderWithProviders();

      await waitFor(() => {
        const addRoleButton = screen.getByRole('button', { name: /add role/i });
        fireEvent.click(addRoleButton);
      });

      await waitFor(() => {
        const roleTypeInput = screen.getByLabelText(/^role/i);
        fireEvent.change(roleTypeInput, { target: { value: 'drug' } });
      });

      const roleTypeField = screen.getByLabelText(/^role/i) as HTMLInputElement;
      expect(roleTypeField.value).toBe('drug');
    });
  });

  describe('Form submission', () => {
    it('submits relation with all fields', async () => {
      (createRelation as any).mockResolvedValue({
        id: 'rel-1',
        source_id: 'source-1',
        kind: 'effect',
        direction: 'positive',
        confidence: 0.9,
        roles: [
          { entity_id: 'entity-1', role_type: 'drug' },
          { entity_id: 'entity-2', role_type: 'condition' },
        ],
        created_at: new Date().toISOString(),
      });

      renderWithProviders();

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByLabelText(/source/i)).toBeInTheDocument();
      });

      // Select source
      const sourceSelect = screen.getByLabelText(/source/i);
      fireEvent.mouseDown(sourceSelect);
      await waitFor(() => {
        fireEvent.click(screen.getByText('Study on Aspirin'));
      });

      // Fill relation fields
      const kindInput = screen.getByLabelText(/relation kind/i);
      const directionInput = screen.getByLabelText(/direction/i);
      const confidenceInput = screen.getByLabelText(/confidence/i);

      fireEvent.change(kindInput, { target: { value: 'effect' } });
      fireEvent.change(directionInput, { target: { value: 'positive' } });
      fireEvent.change(confidenceInput, { target: { value: '0.9' } });

      // Add roles
      const addRoleButton = screen.getByRole('button', { name: /add role/i });
      fireEvent.click(addRoleButton);
      fireEvent.click(addRoleButton);

      await waitFor(() => {
        const entitySelect = screen.getAllByLabelText(/entity/i)[0];
        fireEvent.mouseDown(entitySelect);
      });

      await waitFor(() => {
        fireEvent.click(screen.getByText('aspirin'));
      });

      const firstRoleTypeInput = screen.getAllByLabelText(/^role/i)[0];
      fireEvent.change(firstRoleTypeInput, { target: { value: 'drug' } });

      const secondEntitySelect = screen.getAllByLabelText(/entity/i)[1];
      fireEvent.mouseDown(secondEntitySelect);
      await waitFor(() => {
        fireEvent.click(screen.getByText('headache'));
      });

      const secondRoleTypeInput = screen.getAllByLabelText(/^role/i)[1];
      fireEvent.change(secondRoleTypeInput, { target: { value: 'condition' } });

      // Submit
      const submitButton = screen.getByRole('button', { name: /create/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(createRelation).toHaveBeenCalledWith({
          source_id: 'source-1',
          kind: 'effect',
          direction: 'positive',
          confidence: 0.9,
          roles: [
            { entity_id: 'entity-1', role_type: 'drug' },
            { entity_id: 'entity-2', role_type: 'condition' },
          ],
        });
      });
    });

    it('navigates to the created relation after successful submission', async () => {
      (createRelation as any).mockResolvedValue({
        id: 'rel-1',
        source_id: 'source-1',
        kind: 'effect',
        direction: 'positive',
        confidence: 0.5,
        roles: [],
        created_at: new Date().toISOString(),
      });

      renderWithProviders();

      await waitFor(() => {
        const sourceSelect = screen.getByLabelText(/source/i);
        fireEvent.mouseDown(sourceSelect);
      });

      await waitFor(() => {
        fireEvent.click(screen.getByText('Study on Aspirin'));
      });

      await waitFor(() => {
        const kindInput = screen.getByLabelText(/relation kind/i);
        fireEvent.change(kindInput, { target: { value: 'effect' } });
      });

      const addRoleButton = screen.getByRole('button', { name: /add role/i });
      fireEvent.click(addRoleButton);
      fireEvent.click(addRoleButton);

      await waitFor(() => {
        const entitySelect = screen.getAllByLabelText(/entity/i)[0];
        fireEvent.mouseDown(entitySelect);
      });

      await waitFor(() => {
        fireEvent.click(screen.getByText('aspirin'));
      });

      const firstRoleTypeInput = screen.getAllByLabelText(/^role/i)[0];
      fireEvent.change(firstRoleTypeInput, { target: { value: 'drug' } });

      const secondEntitySelect = screen.getAllByLabelText(/entity/i)[1];
      fireEvent.mouseDown(secondEntitySelect);
      await waitFor(() => {
        fireEvent.click(screen.getByText('headache'));
      });

      const secondRoleTypeInput = screen.getAllByLabelText(/^role/i)[1];
      fireEvent.change(secondRoleTypeInput, { target: { value: 'condition' } });

      const submitButton = screen.getByRole('button', { name: /create/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/relations/rel-1');
      });
    });

    it('displays error message on submission failure', async () => {
      (createRelation as any).mockRejectedValue(new Error('Submission failed'));

      renderWithProviders();

      await waitFor(() => {
        const sourceSelect = screen.getByLabelText(/source/i);
        fireEvent.mouseDown(sourceSelect);
      });

      await waitFor(() => {
        fireEvent.click(screen.getByText('Study on Aspirin'));
      });

      await waitFor(() => {
        const kindInput = screen.getByLabelText(/relation kind/i);
        fireEvent.change(kindInput, { target: { value: 'effect' } });
      });

      const addRoleButton = screen.getByRole('button', { name: /add role/i });
      fireEvent.click(addRoleButton);
      fireEvent.click(addRoleButton);

      await waitFor(() => {
        const entitySelect = screen.getAllByLabelText(/entity/i)[0];
        fireEvent.mouseDown(entitySelect);
      });

      await waitFor(() => {
        fireEvent.click(screen.getByText('aspirin'));
      });

      const firstRoleTypeInput = screen.getAllByLabelText(/^role/i)[0];
      fireEvent.change(firstRoleTypeInput, { target: { value: 'drug' } });

      const secondEntitySelect = screen.getAllByLabelText(/entity/i)[1];
      fireEvent.mouseDown(secondEntitySelect);
      await waitFor(() => {
        fireEvent.click(screen.getByText('headache'));
      });

      const secondRoleTypeInput = screen.getAllByLabelText(/^role/i)[1];
      fireEvent.change(secondRoleTypeInput, { target: { value: 'condition' } });

      const submitButton = screen.getByRole('button', { name: /create/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/submission failed/i)).toBeInTheDocument();
      });
    });

    it('disables submit button while submitting', async () => {
      (createRelation as any).mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 1000))
      );

      renderWithProviders();

      await waitFor(() => {
        const sourceSelect = screen.getByLabelText(/source/i);
        fireEvent.mouseDown(sourceSelect);
      });

      await waitFor(() => {
        fireEvent.click(screen.getByText('Study on Aspirin'));
      });

      await waitFor(() => {
        const kindInput = screen.getByLabelText(/relation kind/i);
        fireEvent.change(kindInput, { target: { value: 'effect' } });
      });

      const addRoleButton = screen.getByRole('button', { name: /add role/i });
      fireEvent.click(addRoleButton);
      fireEvent.click(addRoleButton);

      await waitFor(() => {
        const entitySelect = screen.getAllByLabelText(/entity/i)[0];
        fireEvent.mouseDown(entitySelect);
      });

      await waitFor(() => {
        fireEvent.click(screen.getByText('aspirin'));
      });

      const firstRoleTypeInput = screen.getAllByLabelText(/^role/i)[0];
      fireEvent.change(firstRoleTypeInput, { target: { value: 'drug' } });

      const secondEntitySelect = screen.getAllByLabelText(/entity/i)[1];
      fireEvent.mouseDown(secondEntitySelect);
      await waitFor(() => {
        fireEvent.click(screen.getByText('headache'));
      });

      const secondRoleTypeInput = screen.getAllByLabelText(/^role/i)[1];
      fireEvent.change(secondRoleTypeInput, { target: { value: 'condition' } });

      const submitButton = screen.getByRole('button', { name: /create/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(submitButton).toBeDisabled();
      });
    });
  });

  describe('Query parameter pre-fill', () => {
    it('pre-fills role from entity_id query parameter', async () => {
      mockSearchParams = new URLSearchParams('entity_id=entity-1');
      renderWithProviders();

      await waitFor(() => {
        expect(screen.queryByLabelText(/entity/i)).toBeInTheDocument();
      });
    });
  });

  describe('Relation fields', () => {
    it('updates kind field', async () => {
      renderWithProviders();

      await waitFor(() => {
        const kindInput = screen.getByLabelText(/relation kind/i);
        fireEvent.change(kindInput, { target: { value: 'mechanism' } });
      });

      const kindField = screen.getByLabelText(/relation kind/i) as HTMLInputElement;
      expect(kindField.value).toBe('mechanism');
    });

    it('updates direction field', async () => {
      renderWithProviders();

      await waitFor(() => {
        const directionInput = screen.getByLabelText(/direction/i);
        fireEvent.change(directionInput, { target: { value: 'negative' } });
      });

      const directionField = screen.getByLabelText(/direction/i) as HTMLInputElement;
      expect(directionField.value).toBe('negative');
    });

    it('updates confidence field', async () => {
      renderWithProviders();

      await waitFor(() => {
        const confidenceInput = screen.getByLabelText(/confidence/i);
        fireEvent.change(confidenceInput, { target: { value: '0.75' } });
      });

      const confidenceField = screen.getByLabelText(/confidence/i) as HTMLInputElement;
      expect(confidenceField.value).toBe('0.75');
    });
  });
});
