import { Favorite } from '../components/notebook/Favorite';
import { useCallback, useState } from "react";
import { Link as RouterLink, useNavigate, useLocation, useParams } from "react-router-dom";
import { useAuthContext } from "../auth/AuthContext";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Button,
  Breadcrumbs,
  Chip,
  CircularProgress,
  Divider,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Link,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import EditIcon from "@mui/icons-material/Edit";
import { formatRoleLabel } from "../utils/relationPresentation";
import { PublicationNoticeAlert } from "../components/source-detail/PublicationNoticeAlert";
import { readingTrail, roleKeys, selectionPath } from "../components/research/readingTrail";
import { ExtractedFinding } from "../components/research/ExtractedFinding";
import { participantName } from "../utils/claimPresentation";

import { getRelation } from "../api/relations";
import { deleteRelation } from "../api/relations";
import { getSource } from "../api/sources";
import type { RelationRead } from "../types/relation";
import type { SourceRead } from "../types/source";
import { useAsyncResource } from "../hooks/useAsyncResource";
import { usePageErrorHandler } from "../hooks/usePageErrorHandler";
import { useNotification } from "../notifications/NotificationContext";
import { PageHeader, SectionCard } from "../components/ui";
import { FindingDirection } from "../components/research/OriginalPassage";
import { OriginalNote } from "../components/OriginalNote";
import { readNotes } from "../utils/recordedNotes";

interface RelationDetailData {
  relation: RelationRead;
  source: SourceRead | null;
}

export function RelationDetailView() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const { state } = useLocation();
  const handlePageError = usePageErrorHandler();
  const { showError } = useNotification();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadRelationDetail = useCallback(async (): Promise<RelationDetailData> => {
    if (!id) {
      throw new Error("Missing relation ID");
    }

    const relation = await getRelation(id);
    if (relation.id !== id) throw new Error("Relation ID mismatch");
    const source = relation.source_id ? await getSource(relation.source_id) : null;
    if (source && source.id !== relation.source_id) throw new Error("Source ID mismatch");
    return { relation, source };
  }, [id]);

  const {
    data,
    loading,
    error,
  } = useAsyncResource<RelationDetailData>({
    enabled: Boolean(id),
    deps: [id],
    load: loadRelationDetail,
    onError: (err) => handlePageError(err, "Failed to load relation").userMessage,
  });

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !data) {
    return <Alert severity="error">{error || t("common.error", "An error occurred")}</Alert>;
  }

  const { relation, source } = data;
  const note = readNotes(relation.notes, i18n?.language ?? "en");
  const trail = readingTrail(state, relation.source_id);
  const sourceState = trail ? { reading: { ...trail, focusId: relation.id } } : undefined;
  const label = (role: RelationRead["roles"][number]) => {
    const member = trail?.members.find((item) => item.entity_id === role.entity_id);
    return participantName(member ?? role, i18n?.language);
  };
  const participantSummary = relation.roles
    .map(label)
    .join(" • ");
  const llmProvenanceVisible = Boolean(relation.created_with_llm || relation.llm_review_status);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteRelation(relation.id);
      navigate("/relations");
    } catch (err) {
      showError(err);
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
    }
  };

  return (
    <Stack spacing={2} sx={{ mx: "auto", maxWidth: 1050, overflowWrap: "anywhere" }}>
      <PageHeader
        overline={
          <Breadcrumbs aria-label={t("relation.breadcrumb", "Relation breadcrumb")} sx={{ fontSize: "0.875rem" }}>
            <Link component={RouterLink} to="/relations" underline="hover" color="inherit">
              {t("relations.title", "Relations")}
            </Link>
            {source ? (
              <Link
                component={RouterLink}
                to={`/sources/${source.id}`} state={sourceState}
                underline="hover"
                color="inherit"
                title={source.title ?? undefined}
                sx={{ display: "inline-block", maxWidth: { xs: 160, md: 360 }, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", verticalAlign: "bottom" }}
              >
                {source.title}
              </Link>
            ) : (
              <Typography fontSize="inherit" color="text.primary">
                {relation.source_id}
              </Typography>
            )}
            <Typography fontSize="inherit" color="text.primary">
              {relation.kind
                ? t(`extraction_preview.relation.relationType.${relation.kind}`, relation.kind)
                : t("relation.untitled", "Untitled relation")}
            </Typography>
          </Breadcrumbs>
        }
        title={t("research.relationRecord", "Extraction details")}
        subtitle={
          <Stack spacing={1} component="span" sx={{ display: "flex" }}>
            <Typography component="span" variant="body1" color="text.primary" fontWeight={500}>
              {participantSummary || t("relation.no_participants", "No linked participants")}
            </Typography>
            <Box component="span" sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
              {relation.direction ? (
                <FindingDirection relation={relation} />
              ) : (
                <span>{t("relation.no_direction", "No direction")}</span>
              )}
              <Chip
                label={`${t("relation.roles", "Roles")}: ${relation.roles.length}`}
                variant="outlined"
                size="small"
              />
            </Box>
          </Stack>
        }
        actions={
          <>
            <Favorite kind="finding" id={relation.id} title={participantSummary || relation.kind || t("relation.untitled", "Untitled relation")} to={'/relations/'+relation.id}/>
            {trail && (
              <Button
                startIcon={<ArrowBackIcon />}
                onClick={() => navigate(selectionPath(trail), { replace: true })}
                variant="outlined"
                size="small"
              >
                {t("research.resume")}
              </Button>
            )}
            <Button
              component={RouterLink}
              to={`/sources/${relation.source_id}`} state={sourceState}
              variant="outlined"
              size="small"
            >
              {t("relation.view_source", "View source")}
            </Button>
            {user && (
              <>
                <Button
                  component={RouterLink}
                  to={`/relations/${relation.id}/edit`}
                  startIcon={<EditIcon />}
                  variant="contained"
                  size="small"
                >
                  {t("common.edit", "Edit")}
                </Button>
                <Button
                  color="error"
                  variant="outlined"
                  size="small"
                  onClick={() => setDeleteDialogOpen(true)}
                >
                  {t("common.delete", "Delete")}
                </Button>
              </>
            )}
          </>
        }
      />

      <PublicationNoticeAlert notice={source?.publication_notice} />
      <SectionCard>
        <ExtractedFinding relation={relation} url={source?.url} expanded />
        {source && (
          <Link component={RouterLink} to={`/sources/${source.id}`} state={sourceState}
            sx={{ display: "block", mt: 1.5 }} fontWeight={700}>
            {source.title} {source.year}
          </Link>
        )}
      </SectionCard>
      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h5">
            {t("relation.roles", "Roles")}
          </Typography>
          <Divider />
          {relation.roles.length === 0 ? (
            <Alert severity="info">
              {t("relation.no_roles", "No roles were recorded for this relation.")}
            </Alert>
          ) : (
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(145px,100%),1fr))", gap: 1 }}>
              {relation.roles.map((role) => (
                <Paper key={role.id} variant="outlined" sx={{ p: 2 }}>
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    justifyContent="space-between"
                    spacing={1}
                  >
                    <Box>
                      <Typography variant="subtitle2" color="text.secondary">
                        {roleKeys[role.role_type] ? t("research." + roleKeys[role.role_type]) : formatRoleLabel(role.role_type, t)}
                      </Typography>
                      <Link
                        component={RouterLink}
                        to={`/entities/${role.entity_slug || role.entity_id}`}
                        underline="hover"
                      >
                        {label(role)}
                      </Link>
                    </Box>
                    <Stack direction="row" spacing={1} flexWrap="wrap">
                      {role.weight != null && (
                        <Chip
                          label={`${t("relation.weight", "Weight")}: ${role.weight}`}
                          size="small"
                          variant="outlined"
                        />
                      )}
                      {role.coverage != null && (
                        <Chip
                          label={`${t("relation.coverage", "Coverage")}: ${role.coverage}`}
                          size="small"
                          variant="outlined"
                        />
                      )}
                      {role.disagreement != null && (
                        <Chip
                          label={`${t("relation.disagreement", "Disagreement")}: ${Math.round(role.disagreement * 100)}%`}
                          size="small"
                          variant="outlined"
                        />
                      )}
                    </Stack>
                  </Stack>
                </Paper>
              ))}
            </Box>
          )}
        </Stack>
      </Paper>

      {!source && <Alert severity="info">{t("relation.source_missing")}</Alert>}

      {(note || relation.scope || relation.evidence_context || relation.created_at || relation.updated_at || llmProvenanceVisible) && (
        <Paper sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Typography variant="h5">
              {t("relation.audit_details", "Audit details")}
            </Typography>
            <Divider />
            <Typography variant="body2" color="text.secondary">
              {t("relation.detail_description", "Status and confidence describe the recorded relation.")}
            </Typography>
            <Stack direction="row" gap={1} useFlexGap flexWrap="wrap">
              <Chip size="small" variant="outlined" label={t("relation.status", "Status") + " · " + t(`common.${relation.status}`, relation.status)} />
              {relation.confidence != null && (
                <Chip size="small" variant="outlined" label={t("relation.confidence", "Confidence") + " · " + Math.round(relation.confidence * 100) + "%"} />
              )}
            </Stack>
            {llmProvenanceVisible && (
              <Box>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  {t("relation.llm_provenance", "LLM provenance")}
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  {relation.created_with_llm && (
                    <Chip
                      label={t("relation.llm_model", "Model: {{value}}", {
                        value: relation.created_with_llm,
                      })}
                      size="small"
                      variant="outlined"
                    />
                  )}
                  {relation.llm_review_status && (
                    <Chip
                      label={t("relation.llm_review_status", "Review: {{value}}", {
                        value: t(`review_queue.${relation.llm_review_status}`, relation.llm_review_status),
                      })}
                      size="small"
                      variant="outlined"
                    />
                  )}
                </Stack>
              </Box>
            )}
            {note && (
              <Box>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  {t("evidence.table.notes", "Notes")}
                </Typography>
                <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                  {note.text}
                  <OriginalNote text={note.original} />
                </Typography>
              </Box>
            )}
            {(relation.scope || relation.evidence_context) && <details>
              <summary style={{ cursor: "pointer" }}>{t("research.raw")}</summary>
            {relation.scope && (
              <Box>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  {t("relation.scope", "Scope")}
                </Typography>
                <Typography variant="body2" component="pre" sx={{ m: 0, whiteSpace: "pre-wrap" }}>
                  {JSON.stringify(relation.scope, null, 2)}
                </Typography>
              </Box>
            )}
            {relation.evidence_context && (
              <Box>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  {t("relation.evidence_context", "Evidence context")}
                </Typography>
                <Typography variant="body2" component="pre" sx={{ m: 0, whiteSpace: "pre-wrap" }}>
                  {JSON.stringify(relation.evidence_context, null, 2)}
                </Typography>
              </Box>
            )}
            </details>}
            <Typography variant="body2" color="text.secondary">
              {t("common.created", "Created")}: {new Date(relation.created_at).toLocaleString()}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t("common.updated", "Updated")}: {new Date(relation.updated_at).toLocaleString()}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t("relation.id", "Relation ID")}: {relation.id}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t("relation.source_id", "Source ID")}: {relation.source_id}
            </Typography>
          </Stack>
        </Paper>
      )}

      <Dialog
        open={Boolean(user) && deleteDialogOpen}
        onClose={() => !isDeleting && setDeleteDialogOpen(false)}
      >
        <DialogTitle>{t("relation.delete_confirm_title", "Delete Relation")}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t(
              "relation.delete_confirm_message",
              "Are you sure you want to delete this relation? This action cannot be undone."
            )}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)} disabled={isDeleting}>
            {t("common.cancel", "Cancel")}
          </Button>
          <Button color="error" onClick={() => void handleDelete()} disabled={isDeleting}>
            {isDeleting ? t("common.deleting", "Deleting...") : t("common.delete", "Delete")}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
