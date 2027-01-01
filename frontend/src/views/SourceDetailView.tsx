import { Favorite } from '../components/notebook/Favorite';
import { useCallback, useEffect, useRef, useState } from "react";
import { Link as RouterLink, useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import { useTranslation } from "react-i18next";
import { useNotification } from "../notifications/NotificationContext";
import { useAuthContext } from "../auth/AuthContext";

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Stack,
} from "@mui/material";

import { assertionText, readingTrail, selectedRelation } from "../components/research/readingTrail";
import { guidanceReturn } from "../components/research/guidanceNavigation";
import en from "../components/research/indexedGuidance.en.json";
import fr from "../components/research/indexedGuidance.fr.json";
import { getSource, deleteSource } from "../api/sources";
import { deleteRelation } from "../api/relations";
import { uploadAndExtract, startExtractFromUrlJob } from "../api/extraction";
import { getLongRunningJob } from "../api/longRunningJobs";
import { SourceRead } from "../types/source";
import { RelationRead } from "../types/relation";
import { invalidateSourceFilterCache } from "../utils/cacheUtils";
import { DocumentExtractionPreview, SaveExtractionResult } from "../types/extraction";
import { ExtractionPreview } from "../components/ExtractionPreview";
import { SourceDetailDialogs } from "../components/source-detail/SourceDetailDialogs";
import { SourceEvidenceSection } from "../components/source-detail/SourceEvidenceSection";
import { SourceExtractionSection } from "../components/source-detail/SourceExtractionSection";
import { SourceMetadataSection } from "../components/source-detail/SourceMetadataSection";
import { LinkedReport } from "../components/report/ReportContent";
import { SourceRelationsSection } from "../components/source-detail/SourceRelationsSection";
import { useAsyncResource } from "../hooks/useAsyncResource";
import { usePageErrorHandler } from "../hooks/usePageErrorHandler";
import { useSourceRelations } from "../hooks/useSourceRelations";

export function SourceDetailView() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { state } = useLocation();
  const { t, i18n } = useTranslation();
  const { showError } = useNotification();
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const handlePageError = usePageErrorHandler();

  const {
    relations,
    relationsError,
    reloadRelations,
  } = useSourceRelations(id);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [relationToDelete, setRelationToDelete] = useState<RelationRead | null>(null);
  const [deleteRelationDialogOpen, setDeleteRelationDialogOpen] = useState(false);
  const [deletingRelation, setDeletingRelation] = useState(false);

  // Extraction workflow state
  const [autoExtracting, setAutoExtracting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [extractionPreview, setExtractionPreview] = useState<DocumentExtractionPreview | null>(null);
  const [saveResult, setSaveResult] = useState<SaveExtractionResult | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const lastScrolledRelationIdRef = useRef<string | null>(null);
  const extractionPreviewRef = useRef<HTMLDivElement | null>(null);

  // URL extraction state
  const [urlDialogOpen, setUrlDialogOpen] = useState(false);
  const [urlExtracting, setUrlExtracting] = useState(false);
  const extractionJobStorageKey = user && id ? `hyphagraph.sourceUrlExtractionJobId.${id}` : null;

  const loadSource = useCallback(async (): Promise<SourceRead> => {
    if (!id) {
      throw new Error("Missing source ID");
    }

    const sourceData = await getSource(id);
    if (sourceData.id !== id) throw new Error("Source ID mismatch");
    await reloadRelations();
    return sourceData;
  }, [id, reloadRelations]);

  const {
    data: source,
    loading,
    error,
  } = useAsyncResource<SourceRead>({
    enabled: Boolean(id),
    deps: [id],
    load: loadSource,
    onError: (err) => handlePageError(err, "Failed to load source").userMessage,
  });

  const highlightedRelationId = searchParams.get("relation");

  useEffect(() => {
    if (loading || !source || !highlightedRelationId || relations.length === 0) {
      lastScrolledRelationIdRef.current = null;
      return;
    }

    if (lastScrolledRelationIdRef.current === highlightedRelationId) {
      return;
    }

    const relationExists = relations.some(
      (relation) => relation.id === highlightedRelationId && relation.source_id === source.id,
    );
    if (!relationExists) {
      return;
    }

    const row = document.getElementById(`relation-${highlightedRelationId}`);
    if (!row) {
      return;
    }

    row.scrollIntoView({ behavior: "instant", block: "center" });
    lastScrolledRelationIdRef.current = highlightedRelationId;
  }, [highlightedRelationId, relations, loading, source]);

  useEffect(() => {
    if (!extractionPreview) {
      return;
    }

    extractionPreviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [extractionPreview]);

  const pollUrlExtractionJob = useCallback(async (jobId: string) => {
    const job = await getLongRunningJob<DocumentExtractionPreview>(jobId);

    if (job.status === "succeeded" && job.result_payload) {
      setExtractionPreview(job.result_payload);
      if (extractionJobStorageKey) {
        localStorage.removeItem(extractionJobStorageKey);
      }
      setAutoExtracting(false);
      setUrlExtracting(false);
      return true;
    }

    if (job.status === "failed") {
      if (extractionJobStorageKey) {
        localStorage.removeItem(extractionJobStorageKey);
      }
      showError(job.error_message || "Extraction failed", { autoDismiss: false });
      setAutoExtracting(false);
      setUrlExtracting(false);
      return true;
    }

    setAutoExtracting(true);
    return false;
  }, [extractionJobStorageKey, showError]);

  const pollUrlExtractionJobUntilDone = useCallback((jobId: string) => {
    let cancelled = false;
    let timeoutId: number | undefined;

    const poll = async () => {
      try {
        const done = await pollUrlExtractionJob(jobId);
        if (!done && !cancelled) {
          timeoutId = window.setTimeout(poll, 2000);
        }
      } catch (error) {
        if (!cancelled) {
          if (extractionJobStorageKey) {
            localStorage.removeItem(extractionJobStorageKey);
          }
          showError(error, { autoDismiss: false });
          setAutoExtracting(false);
          setUrlExtracting(false);
        }
      }
    };

    void poll();

    return () => {
      cancelled = true;
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [extractionJobStorageKey, pollUrlExtractionJob, showError]);

  useEffect(() => {
    if (!extractionJobStorageKey) {
      return;
    }

    const jobId = localStorage.getItem(extractionJobStorageKey);
    if (!jobId) {
      return;
    }

    return pollUrlExtractionJobUntilDone(jobId);
  }, [extractionJobStorageKey, pollUrlExtractionJobUntilDone]);

  const handleDelete = async () => {
    if (!id) return;

    setDeleting(true);
    try {
      await deleteSource(id);

      // Invalidate filter options cache since we deleted a source
      invalidateSourceFilterCache();

      navigate("/sources");
    } catch (error) {
      console.error("Failed to delete source:", error);
      showError(error);
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteRelation = async () => {
    if (!relationToDelete || !id) return;

    setDeletingRelation(true);
    try {
      await deleteRelation(relationToDelete.id);
      await reloadRelations();
      setDeleteRelationDialogOpen(false);
      setRelationToDelete(null);
    } catch (error) {
      showError(error);
    } finally {
      setDeletingRelation(false);
    }
  };

  const openDeleteRelationDialog = (relation: RelationRead) => {
    setRelationToDelete(relation);
    setDeleteRelationDialogOpen(true);
  };

  // ============================================================================
  // ONE-CLICK AUTO-EXTRACTION (Smart Workflow)
  // ============================================================================

  const handleAutoExtract = async () => {
    if (!id || !source) return;

    setAutoExtracting(true);
    setSaveResult(null);

    try {
      // Smart detection: use source URL for extraction
      if (source.url) {
        const job = await startExtractFromUrlJob(id, source.url);
        if (extractionJobStorageKey) {
          localStorage.setItem(extractionJobStorageKey, job.job_id);
        }
        pollUrlExtractionJobUntilDone(job.job_id);
      } else {
        // No source URL is available, so route the user into the URL flow directly.
        setUrlDialogOpen(true);
        setAutoExtracting(false);
      }
    } catch (error) {
      showError(error, { autoDismiss: false });
      setAutoExtracting(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !id) return;

    setUploading(true);
    setSaveResult(null);
    setUploadedFileName(file.name);

    try {
      const preview = await uploadAndExtract(id, file);
      setExtractionPreview(preview);
    } catch (error) {
      showError(error, { autoDismiss: false });
      setUploadedFileName(null);
    } finally {
      setUploading(false);
      // Clear file input
      event.target.value = "";
    }
  };

  const handleSaveComplete = async (result: SaveExtractionResult) => {
    setSaveResult(result);
    setExtractionPreview(null);

    await reloadRelations();
  };

  const handleCancelExtraction = () => {
    setExtractionPreview(null);
    setUploadedFileName(null);
  };

  const handleUrlExtraction = async (url: string) => {
    if (!id) return;

    setUrlExtracting(true);
    setSaveResult(null);

    try {
      const job = await startExtractFromUrlJob(id, url);
      if (extractionJobStorageKey) {
        localStorage.setItem(extractionJobStorageKey, job.job_id);
      }
      pollUrlExtractionJobUntilDone(job.job_id);
      setUrlDialogOpen(false);
    } catch (error) {
      showError(error, { autoDismiss: false });
      setUrlExtracting(false);
      throw error; // Re-throw to let dialog handle error display
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !source) {
    return <Alert severity="error">{error || t("common.error", "An error occurred")}</Alert>;
  }

  const hasUrl = !!source.url;
  const hasRelations = relations.length > 0;
  const isHighQuality = source.trust_level != null && source.trust_level >= 0.75;
  const trail = readingTrail(state, source.id);
  const ownRelations = relations.filter((relation) => relation.source_id === source.id);
  const back = guidanceReturn(state, source, ownRelations, highlightedRelationId);
  const selected = selectedRelation(ownRelations, source.id, trail?.focusId);
  const statementCount = ownRelations.filter(assertionText).length;

  return (
    <Stack spacing={2} sx={{ maxWidth: 1050, mx: "auto", overflowWrap: "anywhere" }}>
      <Favorite kind="source" id={source.id} title={source.title} to={'/sources/'+source.id} />
      <SourceMetadataSection
        source={source}
        trail={trail}
        selected={selected}
        relationsCount={ownRelations.length}
        statementsCount={statementCount}
        onDelete={user ? () => setDeleteDialogOpen(true) : undefined}
      />

      <LinkedReport type="study" id={source.id} title={(source.title || source.id).slice(0, 500)} />

      {user && source.status === "confirmed" && (
        <Button
          variant="outlined"
          sx={{ alignSelf: "start" }}
          onClick={() => navigate("/?prepare=&publication=" + encodeURIComponent(source.id))}
        >
          {t("publicationDraft.start")}
        </Button>
      )}
      <SourceEvidenceSection
        source={source}
        relations={ownRelations}
        trail={trail}
        selectedId={selected?.id}
      />

      {user && extractionPreview && (
        <Box ref={extractionPreviewRef}>
          <ExtractionPreview
            preview={extractionPreview}
            onSaveComplete={handleSaveComplete}
            onCancel={handleCancelExtraction}
          />
        </Box>
      )}

      <SourceRelationsSection
        relations={ownRelations}
        trail={trail}
        relationsError={relationsError}
        highlightedRelationId={highlightedRelationId}
        onDeleteRelation={user ? openDeleteRelationDialog : undefined}
      />

      {user && (
        <>
          <SourceExtractionSection
            hasUrl={hasUrl}
            hasRelations={hasRelations}
            relationsCount={relations.length}
            relationsError={relationsError}
            isHighQuality={isHighQuality}
            autoExtracting={autoExtracting}
            uploading={uploading}
            urlExtracting={urlExtracting}
            uploadedFileName={uploadedFileName}
            saveResult={saveResult}
            onClearSaveResult={() => setSaveResult(null)}
            onAutoExtract={() => void handleAutoExtract()}
            onFileUpload={handleFileUpload}
            onOpenUrlDialog={() => setUrlDialogOpen(true)}
            onClearUploadedFile={() => setUploadedFileName(null)}
          />

          <SourceDetailDialogs
            source={source}
            deleteDialogOpen={deleteDialogOpen}
            deleting={deleting}
            onCloseDeleteDialog={() => setDeleteDialogOpen(false)}
            onConfirmDelete={() => void handleDelete()}
            deleteRelationDialogOpen={deleteRelationDialogOpen}
            deletingRelation={deletingRelation}
            relationToDelete={relationToDelete}
            onCloseDeleteRelationDialog={() => setDeleteRelationDialogOpen(false)}
            onConfirmDeleteRelation={() => void handleDeleteRelation()}
            urlDialogOpen={urlDialogOpen}
            urlExtracting={urlExtracting}
            onCloseUrlDialog={() => setUrlDialogOpen(false)}
            onSubmitUrlExtraction={handleUrlExtraction}
          />
        </>
      )}
      {back && (
        <Button
          component={RouterLink}
          {...back}
          replace
          startIcon={<ArrowBackRounded />}
          variant="contained"
          sx={{
            position: "sticky",
            bottom: "max(12px, env(safe-area-inset-bottom))",
            zIndex: 1,
            alignSelf: "start",
            minHeight: 44,
          }}
        >
          {i18n.language.startsWith("fr") ? fr.back : en.back}
        </Button>
      )}
    </Stack>
  );
}
