import { createBrowserRouter, Navigate } from "react-router-dom";
import { Layout } from "../components/Layout";
import { workbenchEnabled } from "../config/navigation";
import { LoadingState } from "../components/ui";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { SuperuserRoute } from "../components/SuperuserRoute";

import { HomeView } from "../views/HomeView";
import { EntitiesView } from "../views/EntitiesView";
import { EntityDetailView } from "../views/EntityDetailView";
import { CreateEntityView } from "../views/CreateEntityView";
import { EditEntityView } from "../views/EditEntityView";
import { SourcesView } from "../views/SourcesView";
import { SourceDetailView } from "../views/SourceDetailView";
import { CreateSourceView } from "../views/CreateSourceView";
import { EditSourceView } from "../views/EditSourceView";
import { SearchView } from "../views/SearchView";
import { AccountView } from "../views/AccountView";
import { ProfileView } from "../views/ProfileView";
import { ChangePasswordView } from "../views/ChangePasswordView";
import { SettingsView } from "../views/SettingsView";
import { CreateRelationView } from "../views/CreateRelationView";
import { EditRelationView } from "../views/EditRelationView";
import { RelationDetailView } from "../views/RelationDetailView";
import RelationsView from "../views/RelationsView";
import RequestPasswordResetView from "../views/RequestPasswordResetView";
import ResetPasswordView from "../views/ResetPasswordView";
import VerifyEmailView from "../views/VerifyEmailView";
import ResendVerificationView from "../views/ResendVerificationView";
import { ExplanationView } from "../views/ExplanationView";
import { ClaimDetailView } from "../views/ClaimDetailView";
import { LegacyPropertyRedirect } from "../views/LegacyPropertyRedirect";
import { NotFoundView, RouteErrorView } from "../views/NotFoundView";
import { SynthesisView } from "../views/SynthesisView";
import { DisagreementsView } from "../views/DisagreementsView";
import { EvidenceView } from "../views/EvidenceView";
import { PubMedImportView } from "../views/PubMedImportView";
import { BulkSourceExtractionView } from "../views/BulkSourceExtractionView";
import InferencesView from "../views/InferencesView";
import { SmartSourceDiscoveryView } from "../views/SmartSourceDiscoveryView";
import { AdminView } from "../views/AdminView";
import { ReviewQueueView } from "../views/ReviewQueueView";
import { ImportEntitiesView } from "../views/ImportEntitiesView";
import { ImportSourcesView } from "../views/ImportSourcesView";
import { BatchCreateRelationsView } from "../views/BatchCreateRelationsView";
import { AboutLayout } from "../views/about/AboutLayout";
import { AboutWhyView } from "../views/about/AboutWhyView";
import { AboutHowView } from "../views/about/AboutHowView";
import { AboutPhysicianView } from "../views/about/AboutPhysicianView";
import { AboutReadingView } from "../views/about/AboutReadingView";
import { AboutScoresView } from "../views/about/AboutScoresView";
import { AboutDataView } from "../views/about/AboutDataView";
import { AboutProjectView } from "../views/about/AboutProjectView";
import { AboutPatientsView } from "../views/about/AboutPatientsView";
import { AboutMethodsView } from "../views/about/AboutMethodsView";
import { AboutHypergraphView } from "../views/about/AboutHypergraphView";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    errorElement: <RouteErrorView />,
    children: [
      workbenchEnabled ? {
        index: true,
        hydrateFallbackElement: <LoadingState />,
        lazy: async () => ({ Component: (await import("../views/WorkbenchView")).WorkbenchHomeView }),
      } : { index: true, element: <HomeView /> },
      ...(workbenchEnabled ? [{
        path: "workbench",
        hydrateFallbackElement: <LoadingState />,
        lazy: async () => ({ Component: (await import("../views/WorkbenchView")).WorkbenchView }),
      }] : []),

      { path: "entities", element: <EntitiesView /> },
      { path: "entities/new", element: <ProtectedRoute><CreateEntityView /></ProtectedRoute> },
      { path: "entities/import", element: <ProtectedRoute><ImportEntitiesView /></ProtectedRoute> },
      { path: "entities/:id", element: <EntityDetailView /> },
      { path: "entities/:id/edit", element: <ProtectedRoute><EditEntityView /></ProtectedRoute> },
      { path: "entities/:id/synthesis", element: <SynthesisView /> },
      { path: "entities/:id/disagreements", element: <DisagreementsView /> },
      { path: "entities/:id/evidence", element: <EvidenceView /> },
      { path: "entities/:id/claims/:claimId", element: <ClaimDetailView /> },
      { path: "entities/:id/claims/:claimId/evidence", element: <EvidenceView /> },
      // Per-role "property" pages were replaced by claim pages: old links land on the entity.
      { path: "entities/:id/properties/*", element: <LegacyPropertyRedirect /> },
      { path: "explain/:entityId/:claimId", element: <ExplanationView /> },

      { path: "sources", element: <SourcesView /> },
      { path: "sources/new", element: <ProtectedRoute><CreateSourceView /></ProtectedRoute> },
      { path: "sources/import", element: <ProtectedRoute><ImportSourcesView /></ProtectedRoute> },
      { path: "sources/import-pubmed", element: <ProtectedRoute><PubMedImportView /></ProtectedRoute> },
      { path: "sources/smart-discovery", element: <ProtectedRoute><SmartSourceDiscoveryView /></ProtectedRoute> },
      { path: "sources/bulk-extraction", element: <ProtectedRoute><BulkSourceExtractionView /></ProtectedRoute> },
      { path: "sources/:id", element: <SourceDetailView /> },
      { path: "sources/:id/edit", element: <ProtectedRoute><EditSourceView /></ProtectedRoute> },

      {
        path: "about",
        element: <AboutLayout />,
        children: [
          { index: true, element: <AboutWhyView /> },
          { path: "how-it-works", element: <AboutHowView /> },
          { path: "physician", element: <AboutPhysicianView /> },
          { path: "reading", element: <AboutReadingView /> },
          { path: "scores", element: <AboutScoresView /> },
          { path: "data", element: <AboutDataView /> },
          { path: "project", element: <AboutProjectView /> },
          { path: "patients", element: <AboutPatientsView /> },
          { path: "methods", element: <AboutMethodsView /> },
          { path: "hypergraph", element: <AboutHypergraphView /> },
        ],
      },

      { path: "search", element: <SearchView /> },
      { path: "inferences", element: <InferencesView /> },

      { path: "account", element: <AccountView /> },
      { path: "profile", element: <ProfileView /> },
      { path: "change-password", element: <ChangePasswordView /> },
      { path: "settings", element: <SettingsView /> },
      { path: "admin", element: <SuperuserRoute><AdminView /></SuperuserRoute> },
      { path: "forgot-password", element: <RequestPasswordResetView /> },
      { path: "reset-password", element: <ResetPasswordView /> },
      { path: "verify-email", element: <VerifyEmailView /> },
      { path: "resend-verification", element: <ResendVerificationView /> },

      { path: "relations", element: <RelationsView /> },
      { path: "relations/new", element: <ProtectedRoute><CreateRelationView /></ProtectedRoute> },
      { path: "relations/batch", element: <ProtectedRoute><BatchCreateRelationsView /></ProtectedRoute> },
      { path: "relations/:id", element: <RelationDetailView /> },
      { path: "relations/:id/edit", element: <ProtectedRoute><EditRelationView /></ProtectedRoute> },

      { path: "review-queue", element: <SuperuserRoute><ReviewQueueView /></SuperuserRoute> },

      // Addresses people type by habit, then anything unknown.
      { path: "login", element: <Navigate to="/account" replace /> },
      { path: "register", element: <Navigate to="/account" replace /> },
      { path: "*", element: <NotFoundView /> },
    ],
  },
]);
