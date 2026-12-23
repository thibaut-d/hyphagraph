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
import OpenInNewIcon from "@mui/icons-material/OpenInNew";

import { getRelation } from "../api/relations";
import { deleteRelation } from "../api/relations";
import { getSource } from "../api/sources";
import type { RelationRead } from "../types/relation";
import type { SourceRead } from "../types/source";
import { useAsyncResource } from "../hooks/useAsyncResource";
import { usePageErrorHandler } from "../hooks/usePageErrorHandler";
import { useNotification } from "../notifications/NotificationContext";
import { DirectionBadge, PageHeader } from "../components/ui";

interface RelationDetailData {
  relation: RelationRead;
  source: SourceRead | null;
}

function formatNotes(notes: string | Record<string, string> | null | undefined) {
  if (!notes) {
    return null;
  }

  if (typeof notes === "string") {
    return notes;
  }

  return Object.entries(notes)
    .map(([language, value]) => `${language}: ${value}`)
    .join("\n");
}

export function RelationDetailView() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const fromResearch = useLocation().state?.fromResearchRelation === id;
  const handlePageError = usePageErrorHandler();
  const { showError } = useNotification();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadRelationDetail = useCallback(async (): Promise<RelationDetailData> => {
    if (!id) {
      throw new Error("Missing relation ID");
    }

    const relation = await getRelation(id);
    const source = relation.source_id ? await getSource(relation.source_id) : null;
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
  const notesText = formatNotes(relation.notes);
  const participantSummary = relation.roles
    .map((role) => role.entity_slug || role.entity_id)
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
    <Stack spacing={3}>
      <PageHeader
        overline={
          <Breadcrumbs aria-label={t("relation.breadcrumb", "Relation breadcrumb")} sx={{ fontSize: "0.875rem" }}>
            <Link component={RouterLink} to="/relations" underline="hover" color="inherit">
              {t("relations.title", "Relations")}
            </Link>
            {source ? (
              <Link
                component={RouterLink}
                to={`/sources/${source.id}`}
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
              {relation.kind || t("relation.untitled", "Untitled relation")}
            </Typography>
          </Breadcrumbs>
        }
        title={relation.kind || t("relation.untitled", "Untitled relation")}
        subtitle={
          <Stack spacing={1} component="span" sx={{ display: "flex" }}>
            <Typography component="span" variant="body1" color="text.primary" fontWeight={500}>
              {participantSummary || t("relation.no_participants", "No linked participants")}
            </Typography>
            <span>
              {t(
                "relation.detail_description",
                "Document-grounded relation with explicit roles, direction, and source traceability."
              )}
            </span>
            <Box component="span" sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
              {relation.direction ? (
                <DirectionBadge direction={relation.direction} />
              ) : (
                <span>{t("relation.no_direction", "No direction")}</span>
              )}
              <Chip
                label={`${t("relation.roles", "Roles")}: ${relation.roles.length}`}
                variant="outlined"
                size="small"
              />
              {relation.confidence != null && (
                <Chip
                  label={`${t("relation.confidence", "Confidence")}: ${Math.round(relation.confidence * 100)}%`}
                  variant="outlined"
                  size="small"
                />
              )}
              <Chip
                label={`${t("relation.status", "Status")}: ${relation.status}`}
                variant="outlined"
                size="small"
              />
            </Box>
          </Stack>
        }
        actions={
          <>
            {fromResearch && (
              <Button
                startIcon={<ArrowBackIcon />}
                onClick={() => navigate(-1)}
                variant="outlined"
                size="small"
              >
                {t("research.resume")}
              </Button>
            )}
            <Button
              component={RouterLink}
              to={`/sources/${relation.source_id}`}
              endIcon={<OpenInNewIcon />}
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

      <Paper sx={{ p: 3 }}>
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
            <Stack spacing={1.5}>
              {relation.roles.map((role) => (
                <Paper key={role.id} variant="outlined" sx={{ p: 2 }}>
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    justifyContent="space-between"
                    spacing={1}
                  >
                    <Box>
                      <Typography variant="subtitle2" color="text.secondary">
                        {role.role_type}
                      </Typography>
                      <Link
                        component={RouterLink}
                        to={`/entities/${role.entity_slug || role.entity_id}`}
                        underline="hover"
                      >
                        {role.entity_slug || role.entity_id}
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
            </Stack>
          )}
        </Stack>
      </Paper>

      <Paper sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography variant="h5">
            {t("relation.source_context", "Source context")}
          </Typography>
          <Divider />
          {source ? (
            <Stack spacing={1}>
              <Link component={RouterLink} to={`/sources/${source.id}`} variant="h6" underline="hover">
                {source.title}
              </Link>
              <Typography variant="body2" color="text.secondary">
                {[
                  source.kind,
                  source.year ? String(source.year) : null,
                  source.authors?.length ? source.authors.slice(0, 3).join(", ") : null,
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </Typography>
              {source.summary?.en && (
                <Typography variant="body2">
                  {source.summary.en}
                </Typography>
              )}
            </Stack>
          ) : (
            <Alert severity="info">
              {t("relation.source_missing", "Source details are unavailable for this relation.")}
            </Alert>
          )}
        </Stack>
      </Paper>

      {(notesText || relation.scope || relation.evidence_context || relation.created_at || relation.updated_at || llmProvenanceVisible) && (
        <Paper sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Typography variant="h5">
              {t("relation.audit_details", "Audit details")}
            </Typography>
            <Divider />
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
                        value: relation.llm_review_status,
                      })}
                      size="small"
                      variant="outlined"
                    />
                  )}
                </Stack>
              </Box>
            )}
            {notesText && (
              <Box>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  {t("evidence.table.notes", "Notes")}
                </Typography>
                <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                  {notesText}
                </Typography>
              </Box>
            )}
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
