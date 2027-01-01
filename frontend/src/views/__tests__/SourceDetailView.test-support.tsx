import type { ContextType } from "react";
import { render, type RenderResult } from "@testing-library/react";
import { BrowserRouter, Route, Routes } from "react-router";
import { vi } from "vitest";

import { SourceDetailView } from "../SourceDetailView";
import { ReportContext } from "../../components/report/reportContext";
import { NotificationProvider } from "../../notifications/NotificationContext";
import type { SourceRead } from "../../types/source";
import type { RelationRead } from "../../types/relation";
import * as sourcesApi from "../../api/sources";
import * as relationsApi from "../../api/relations";

export const session = { signedIn: true };
vi.mock("../../auth/AuthContext", () => ({
  useAuthContext: () => ({ user: session.signedIn ? { id: "reader" } : null }),
}));

vi.mock("../../api/sources", () => ({
  getSource: vi.fn(),
  deleteSource: vi.fn(),
}));

vi.mock("../../api/relations", () => ({
  listRelationsBySource: vi.fn(),
  deleteRelation: vi.fn(),
}));

vi.mock("../../utils/cacheUtils", () => ({
  invalidateSourceFilterCache: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    i18n: { language: "en" },
    t: (
      key: string,
      defaultValueOrOptions?: string | { defaultValue?: string },
      interpolation?: Record<string, string | number>,
    ) => {
      const applyInterpolation = (value: string) => {
        if (!interpolation) {
          return value;
        }
        return Object.entries(interpolation).reduce(
          (result, [token, replacement]) =>
            result.split(`{{${token}}}`).join(String(replacement)),
          value,
        );
      };

      if (typeof defaultValueOrOptions === "string") {
        return applyInterpolation(defaultValueOrOptions);
      }
      return applyInterpolation(defaultValueOrOptions?.defaultValue || key);
    },
  }),
  initReactI18next: { type: '3rdParty', init: () => {} },
}));

export const mockNavigate = vi.fn();
vi.mock("react-router", async () => {
  const actual = await vi.importActual("react-router");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

export const getSource = vi.mocked(sourcesApi.getSource);
export const deleteSource = vi.mocked(sourcesApi.deleteSource);
export const listRelationsBySource = vi.mocked(relationsApi.listRelationsBySource);
export const deleteRelation = vi.mocked(relationsApi.deleteRelation);

export const mockSource: SourceRead = {
  id: "123e4567-e89b-12d3-a456-426614174000",
  kind: "study",
  title: "Test Study on Aspirin",
  year: 2020,
  trust_level: 0.85,
  url: "https://example.com/study",
  authors: ["Author A", "Author B"],
  summary: {
    en: "This study reports that aspirin reduced platelet aggregation in the observed cohort.",
  },
  created_at: new Date().toISOString(),
  status: "confirmed",
};

export const mockRelations: RelationRead[] = [
  {
    id: "rel-1",
    source_id: "123e4567-e89b-12d3-a456-426614174000",
    kind: "effect",
    direction: "positive",
    confidence: 0.9,
    roles: [{ id: "role-1", relation_revision_id: "rev-1", role_type: "drug", entity_id: "entity-1", entity_slug: "aspirin" }],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    status: "confirmed",
  },
  {
    id: "rel-2",
    source_id: "123e4567-e89b-12d3-a456-426614174000",
    kind: "mechanism",
    direction: "supports",
    confidence: 0.8,
    notes: "Aspirin inhibits cyclooxygenase in platelets.",
    roles: [{ id: "role-2", relation_revision_id: "rev-2", role_type: "drug", entity_id: "entity-2", entity_slug: "platelets" }],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    status: "confirmed",
  },
];

export function renderSourceDetailView(sourceId: string): RenderResult {
  return renderSourceDetailViewAt(`/sources/${sourceId}`);
}

export function renderSourceDetailViewAt(
  path: string,
  openReport: ContextType<typeof ReportContext> = null,
): RenderResult {
  return render(
    <ReportContext.Provider value={openReport}>
    <NotificationProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/sources/:id" element={<SourceDetailView />} />
        </Routes>
      </BrowserRouter>
    </NotificationProvider>
    </ReportContext.Provider>,
    {
      wrapper: ({ children }) => {
        window.history.pushState({}, "", path);
        return <>{children}</>;
      },
    }
  );
}
